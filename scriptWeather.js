//This project uses the OpenWeather API.
//Setup:
//1. Get a free API key from https://openweathermap.org/api
//2. Open scriptWeather.js
//3. Replace: const API_KEY = "YOUR_API_KEY_HERE";
//4. With your own API key.
//5. Then run the project.
//=========================================================
const API_KEY = "YOUR_API_KEY_HERE";;
// =========================================================

const input     = document.getElementById("cityInput");
const acList    = document.getElementById("autocomplete-list");
const searchBtn = document.getElementById("searchBtn");
const errorMsg  = document.getElementById("error-msg");
const loading   = document.getElementById("loading");
const result    = document.getElementById("weather-result");

let debounceTimer = null;
let acIndex = -1;j
let acItems = [];

// ─── WEATHER ICON MAP ──────────────────────────────────────
const iconMap = {
  "01d": "☀️",  "01n": "🌙",
  "02d": "⛅",  "02n": "⛅",
  "03d": "☁️",  "03n": "☁️",
  "04d": "☁️",  "04n": "☁️",
  "09d": "🌧️", "09n": "🌧️",
  "10d": "🌦️", "10n": "🌦️",
  "11d": "⛈️", "11n": "⛈️",
  "13d": "❄️",  "13n": "❄️",
  "50d": "🌫️", "50n": "🌫️"
};

// ─── BACKGROUND GRADIENT BY WEATHER CODE ──────────────────
function setBgClass(iconCode) {
  document.body.className = "";
  const code = iconCode || "";
  if (code.startsWith("01")) {
    document.body.classList.add(code.endsWith("d") ? "sunny" : "clear");
  } else if (["02","03","04"].some(p => code.startsWith(p))) {
    document.body.classList.add("cloudy");
  } else if (["09","10"].some(p => code.startsWith(p))) {
    document.body.classList.add("rain");
  } else if (code.startsWith("11")) {
    document.body.classList.add("thunder");
  } else if (code.startsWith("13")) {
    document.body.classList.add("snow");
  } else if (code.startsWith("50")) {
    document.body.classList.add("fog");
  }
}

// ─── FORMAT UNIX → HH:MM (local city time) ────────────────
function fmtTime(unix, offset) {
  const d = new Date((unix + offset) * 1000);
  return d.toUTCString().slice(17, 22);
}

// ─── FORMAT DAY NAME ──────────────────────────────────────
function dayName(unix) {
  return new Date(unix * 1000).toLocaleDateString("en-US", { weekday: "short" });
}

// ─── UI HELPERS ───────────────────────────────────────────
function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.style.display = "block";
  result.style.display = "none";
}
function hideError() {
  errorMsg.style.display = "none";
}
function showLoading() {
  loading.style.display = "block";
  result.style.display = "none";
  hideError();
}
function hideLoading() {
  loading.style.display = "none";
}

// ─── AUTOCOMPLETE: FETCH CITY SUGGESTIONS ─────────────────
async function fetchSuggestions(query) {
  if (!query || query.length < 2) { closeAC(); return; }
  try {
    const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=6&appid=${API_KEY}`;
    const res = await fetch(url);
    const data = await res.json();
    renderAC(data);
  } catch {
    closeAC();
  }
}

// ─── RENDER AUTOCOMPLETE LIST ─────────────────────────────
function renderAC(cities) {
  acList.innerHTML = "";
  acItems = cities;
  acIndex = -1;

  if (!cities || cities.length === 0) { closeAC(); return; }

  cities.forEach((city) => {
    const div = document.createElement("div");
    div.className = "autocomplete-item";
    div.innerHTML = `
      <span class="city-name">${city.name}</span>
      <span class="country-name">${city.state ? city.state + ", " : ""}${city.country}</span>
    `;
    div.addEventListener("mousedown", (e) => {
      e.preventDefault();
      selectCity(city);
    });
    acList.appendChild(div);
  });

  acList.classList.add("show");
}

// ─── CLOSE AUTOCOMPLETE ───────────────────────────────────
function closeAC() {
  acList.classList.remove("show");
  acList.innerHTML = "";
  acItems = [];
  acIndex = -1;
}

// ─── SELECT A CITY FROM AUTOCOMPLETE ──────────────────────
function selectCity(city) {
  input.value = city.name;
  closeAC();
  fetchWeather(city.name, city.lat, city.lon);
}

// ─── KEYBOARD NAVIGATION ──────────────────────────────────
input.addEventListener("keydown", (e) => {
  const items = acList.querySelectorAll(".autocomplete-item");

  if (e.key === "ArrowDown") {
    e.preventDefault();
    acIndex = Math.min(acIndex + 1, items.length - 1);
    items.forEach((el, i) => el.classList.toggle("active", i === acIndex));

  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    acIndex = Math.max(acIndex - 1, -1);
    items.forEach((el, i) => el.classList.toggle("active", i === acIndex));

  } else if (e.key === "Enter") {
    if (acIndex >= 0 && acItems[acIndex]) {
      selectCity(acItems[acIndex]);
    } else {
      closeAC();
      const q = input.value.trim();
      if (q) fetchWeather(q);
    }

  } else if (e.key === "Escape") {
    closeAC();
  }
});

// ─── DEBOUNCED INPUT → AUTOCOMPLETE ──────────────────────
input.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => fetchSuggestions(input.value.trim()), 280);
});

// ─── CLOSE AUTOCOMPLETE ON OUTSIDE CLICK ─────────────────
document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-wrapper")) closeAC();
});

// ─── SEARCH BUTTON CLICK ──────────────────────────────────
searchBtn.addEventListener("click", () => {
  const q = input.value.trim();
  if (q) { closeAC(); fetchWeather(q); }
});

// ─── MAIN FETCH: GET WEATHER FOR A CITY ───────────────────
async function fetchWeather(city, lat, lon) {
  showLoading();

  // Step 1: resolve coordinates if not already known
  if (lat === undefined || lon === undefined) {
    const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(city)}&limit=1&appid=${API_KEY}`;
    const geoRes = await fetch(geoUrl);
    const geoData = await geoRes.json();

    if (!geoData || geoData.length === 0) {
      hideLoading();
      showError(`City "${city}" not found. Please check the spelling.`);
      return;
    }

    lat  = geoData[0].lat;
    lon  = geoData[0].lon;
    city = geoData[0].name;
  }

  // Step 2: fetch current weather
  const currentUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
  const currentRes = await fetch(currentUrl);
  const current    = await currentRes.json();

  if (current.cod !== 200) {
    hideLoading();
    showError(current.message || "Could not fetch weather data.");
    return;
  }

  // Step 3: fetch 5-day forecast
  const forecastUrl  = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
  const forecastRes  = await fetch(forecastUrl);
  const forecastData = await forecastRes.json();

  hideLoading();
  renderWeather(current, forecastData);
}

// ─── RENDER ALL WEATHER DATA TO THE DOM ───────────────────
function renderWeather(cur, fc) {
  const icon = iconMap[cur.weather[0].icon] || "🌤️";

  document.getElementById("r-city").textContent      = cur.name;
  document.getElementById("r-country").textContent   = cur.sys.country;
  document.getElementById("r-icon").textContent      = icon;
  document.getElementById("r-temp").textContent      = Math.round(cur.main.temp);
  document.getElementById("r-condition").textContent = cur.weather[0].description;
  document.getElementById("r-hilo").textContent      =
    `H: ${Math.round(cur.main.temp_max)}°  ·  L: ${Math.round(cur.main.temp_min)}°  ·  Feels like ${Math.round(cur.main.feels_like)}°`;
  document.getElementById("r-humidity").textContent   = cur.main.humidity + "%";
  document.getElementById("r-wind").textContent       = Math.round(cur.wind.speed * 3.6) + " km/h";
  document.getElementById("r-visibility").textContent = (cur.visibility / 1000).toFixed(1) + " km";
  document.getElementById("r-feels").textContent      = Math.round(cur.main.feels_like) + "°C";
  document.getElementById("r-sunrise").textContent    = fmtTime(cur.sys.sunrise, cur.timezone);
  document.getElementById("r-sunset").textContent     = fmtTime(cur.sys.sunset, cur.timezone);

  setBgClass(cur.weather[0].icon);

  // ─── BUILD 5-DAY FORECAST ─────────────────────────────
  const days = {};
  fc.list.forEach(item => {
    const key = new Date(item.dt * 1000).toDateString();
    if (!days[key]) {
      days[key] = { dt: item.dt, highs: [], lows: [], icons: [], pop: [] };
    }
    days[key].highs.push(item.main.temp_max);
    days[key].lows.push(item.main.temp_min);
    days[key].icons.push(item.weather[0].icon);
    days[key].pop.push(item.pop || 0);
  });

  const forecastEl = document.getElementById("r-forecast");
  forecastEl.innerHTML = "";

  Object.values(days).slice(0, 5).forEach(day => {
    const high = Math.round(Math.max(...day.highs));
    const low  = Math.round(Math.min(...day.lows));
    const icon = iconMap[day.icons[Math.floor(day.icons.length / 2)]] || "🌤️";
    const rain = Math.round(Math.max(...day.pop) * 100);
    const name = dayName(day.dt);

    const div = document.createElement("div");
    div.className = "forecast-day";
    div.innerHTML = `
      <div class="fc-day-name">${name}</div>
      <div class="fc-icon">${icon}</div>
      <div class="fc-high">${high}°</div>
      <div class="fc-low">${low}°</div>
      ${rain > 0 ? `<div class="fc-rain">💧${rain}%</div>` : ""}
    `;
    forecastEl.appendChild(div);
  });

  result.style.display = "block";
}
