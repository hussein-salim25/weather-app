// ===== CONFIG =====
const API_KEY = "dcb0d27c63eb3a63b3d1b4c426160113"; // OpenWeatherMap
const TZDB_KEY = "S51IHEKE6S0W"; // your TimeZoneDB key


// ===== ELEMENTS =====
const loading = document.getElementById("loadingScreen");
const unitSelect = document.getElementById("unitSelect");
const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const bgvideo = document.getElementById("bgvideo");
const bgvideoSource = bgvideo?.querySelector("source");

const currentEl = {
  city: document.querySelector(".city"),
  country: document.querySelector(".country"),
  date: document.querySelector(".date"),
  time: document.querySelector(".time"),
  icon: document.querySelector(".icon"),
  temp: document.querySelector(".temp"),
  cond: document.querySelector(".cond"),
  wind: document.querySelector(".wind"),
  humidity: document.querySelector(".humidity"),
  pressure: document.querySelector(".pressure"),
  sunrise: document.querySelector(".sunrise"),
  sunset: document.querySelector(".sunset"),
  feels: document.querySelector(".feels"),
  precip: document.querySelector(".precip"),
};

const hourlyWrap = document.getElementById("hourly");
const dailyWrap = document.getElementById("daily");

// ===== HELPERS =====
const showLoading = () => loading.classList.remove("hidden");
const hideLoading = () => loading.classList.add("hidden");

function iconUrl(code) {
  return `https://openweathermap.org/img/wn/${code}@2x.png`;
}

function setBackgroundVideo(hourLocal, weather) {
  if (!bgvideo || !bgvideoSource) return;

  const VIDEO_SOURCES = {
    clear: "./assets/bg-videos/0_Blue_Sky_3840x2160.mp4",
    clouds: "./assets/bg-videos/0_Clouds_Sky_3840x2160.mp4",
    rain: "./assets/bg-videos/458370_City_Town_3840x2160.mp4",
    snow: "./assets/bg-videos/6477942_Snow_Winter_3840x2160.mp4",
    mist: "./assets/bg-videos/5727_Dust_Particles_1920x1080.mp4",
    evening: "./assets/bg-videos/4778474_Downtown_City_3840x2160.mp4",
    night: "./assets/bg-videos/7031039_Above_Abstract_3840x2160.mp4",
    morning: "./assets/bg-videos/0_Blue_Sky_3840x2160.mp4",
    default: "./assets/bg-videos/7031039_Above_Abstract_3840x2160.mp4"
  };

  let src = VIDEO_SOURCES.default;

  if (weather) {
    const w = weather.toLowerCase();
    if (w.includes("clear")) src = VIDEO_SOURCES.clear;
    else if (w.includes("cloud")) src = VIDEO_SOURCES.clouds;
    else if (w.includes("rain") || w.includes("drizzle")) src = VIDEO_SOURCES.rain;
    else if (w.includes("snow")) src = VIDEO_SOURCES.snow;
    else if (w.includes("mist") || w.includes("fog") || w.includes("haze") || w.includes("dust"))
      src = VIDEO_SOURCES.mist;
  }

  if (src === VIDEO_SOURCES.default) {
    if (hourLocal >= 5 && hourLocal < 17) src = VIDEO_SOURCES.morning;
    else if (hourLocal >= 17 && hourLocal < 20) src = VIDEO_SOURCES.evening;
    else src = VIDEO_SOURCES.night;
  }

  bgvideoSource.src = src;
  bgvideo.load();
  bgvideo.muted = true;
  bgvideo.play().catch(err => console.warn("Autoplay prevented:", err));
  bgvideo.classList.remove("hidden");
}

function precipFromCurrent(curr) {
  const rain = curr.rain?.["1h"] ?? curr.rain ?? 0;
  const snow = curr.snow?.["1h"] ?? curr.snow ?? 0;
  return ((typeof rain === "number" ? rain : 0) + (typeof snow === "number" ? snow : 0));
}

// ===== API =====
async function geocodeCity(q) {
  const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(q)}&limit=1&appid=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed geocoding");
  const data = await res.json();
  if (!data.length) throw new Error("City not found");
  const { lat, lon, country, name, state } = data[0];
  return { lat, lon, country, name, state };
}

async function getCurrent(lat, lon, units = "metric") {
  const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed current weather");
  return res.json();
}

async function getForecast(lat, lon, units = "metric") {
  const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed forecast");
  return res.json();
}

async function getTimeZone(lat, lon) {
  const url = `https://api.timezonedb.com/v2.1/get-time-zone?key=${TZDB_KEY}&format=json&by=position&lat=${lat}&lng=${lon}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch timezone");
  return res.json(); // returns { zoneName: "Africa/Nairobi", ... }
}

// ===== RENDER =====
function renderCurrent(current, place, units, tzName) {
  const dateFmt = new Intl.DateTimeFormat([], {
    timeZone: tzName,
    weekday: "short",
    month: "short",
    day: "numeric"
  });
  const timeFmt = new Intl.DateTimeFormat([], {
    timeZone: tzName,
    hour: "2-digit",
    minute: "2-digit"
  });

  const now = new Date();
  const sunrise = new Date(current.sys.sunrise * 1000);
  const sunset = new Date(current.sys.sunset * 1000);

  currentEl.city.textContent = place.name;
  currentEl.country.textContent = place.country || "";
  currentEl.date.textContent = dateFmt.format(now);
  currentEl.time.textContent = timeFmt.format(now);

  const ic = current.weather?.[0]?.icon ?? "01d";
  const cond = current.weather?.[0]?.description ?? "-";
  currentEl.icon.src = iconUrl(ic);
  currentEl.icon.alt = cond;
  currentEl.cond.textContent = cond.replace(/\b\w/g, m => m.toUpperCase());

  const tempUnit = units === "metric" ? "°C" : "°F";
  const speedUnit = units === "metric" ? "m/s" : "mph";

  currentEl.temp.textContent = `${Math.round(current.main.temp)}${tempUnit}`;
  currentEl.feels.textContent = `${Math.round(current.main.feels_like)}${tempUnit}`;
  currentEl.wind.textContent = `${Math.round(current.wind.speed)} ${speedUnit}`;
  currentEl.humidity.textContent = `${current.main.humidity}%`;
  currentEl.pressure.textContent = `${current.main.pressure} hPa`;
  currentEl.sunrise.textContent = timeFmt.format(sunrise);
  currentEl.sunset.textContent = timeFmt.format(sunset);

  const precip = precipFromCurrent(current);
  currentEl.precip.textContent = precip ? `${precip} mm (last hr)` : "—";

  const hourLocal = Number(timeFmt.formatToParts(now).find(p => p.type === "hour").value);
  setBackgroundVideo(hourLocal, current.weather?.[0]?.main || current.weather?.[0]?.description);
}

function renderHourly(forecast, units, tzName) {
  hourlyWrap.innerHTML = "";
  const tempUnit = units === "metric" ? "°C" : "°F";
  const timeFmt = new Intl.DateTimeFormat([], { timeZone: tzName, hour: "2-digit", minute: "2-digit" });

  forecast.list.slice(0, 8).forEach(item => {
    const dt = new Date(item.dt * 1000);
    const ic = item.weather?.[0]?.icon ?? "01d";
    const div = document.createElement("div");
    div.className = "hour";
    div.innerHTML = `
      <div class="h">${timeFmt.format(dt)}</div>
      <img src="${iconUrl(ic)}" alt="">
      <div class="t">${Math.round(item.main.temp)}${tempUnit}</div>
    `;
    hourlyWrap.appendChild(div);
  });
}

function renderDaily(forecast, units, tzName) {
  dailyWrap.innerHTML = "";
  const tempUnit = units === "metric" ? "°C" : "°F";
  const dateFmt = new Intl.DateTimeFormat([], { timeZone: tzName, weekday: "short", month: "short", day: "numeric" });

  const byDay = {};
  forecast.list.forEach(item => {
    const dt = new Date(item.dt * 1000);
    const key = dt.toLocaleDateString("en-CA", { timeZone: tzName });
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(item);
  });

  Object.entries(byDay).slice(0, 5).forEach(([dateStr, arr]) => {
    const temps = arr.map(a => a.main.temp);
    const min = Math.round(Math.min(...temps));
    const max = Math.round(Math.max(...temps));
    const noon = arr[Math.floor(arr.length / 2)];
    const ic = noon?.weather?.[0]?.icon ?? "01d";

    const div = document.createElement("div");
    const date = new Date(dateStr + "T12:00:00");
    div.className = "day";
    div.innerHTML = `
      <div class="d">${dateFmt.format(date)}</div>
      <img src="${iconUrl(ic)}" alt="">
      <div><span class="hi">${max}${tempUnit}</span> / <span class="lo">${min}${tempUnit}</span></div>
    `;
    dailyWrap.appendChild(div);
  });
}

// ===== CONTROLLER =====
async function loadByCity(city, units) {
  showLoading();
  try {
    const place = await geocodeCity(city);
    const [current, forecast, tzData] = await Promise.all([
      getCurrent(place.lat, place.lon, units),
      getForecast(place.lat, place.lon, units),
      getTimeZone(place.lat, place.lon)
    ]);

    renderCurrent(current, place, units, tzData.zoneName);
    renderHourly(forecast, units, tzData.zoneName);
    renderDaily(forecast, units, tzData.zoneName);

  } catch (err) {
    alert(err.message || "Failed to load weather.");
    console.error(err);
  } finally {
    hideLoading();
  }
}

async function loadByGeolocation(units) {
  showLoading();
  try {
    const pos = await new Promise((res, rej) =>
      navigator.geolocation
        ? navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 10000 })
        : rej(new Error("Geolocation not supported"))
    );

    const { latitude: lat, longitude: lon } = pos.coords;
    const revUrl = `https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${API_KEY}`;
    const place = await fetch(revUrl).then(r => r.json()).then(a => a?.[0] ?? { name: "Your Location", country: "" });

    const [current, forecast, tzData] = await Promise.all([
      getCurrent(lat, lon, units),
      getForecast(lat, lon, units),
      getTimeZone(lat, lon)
    ]);

    renderCurrent(current, place, units, tzData.zoneName);
    renderHourly(forecast, units, tzData.zoneName);
    renderDaily(forecast, units, tzData.zoneName);

  } catch (err) {
    console.warn("Geolocation failed, falling back to London.", err);
    await loadByCity("London", units);
  } finally {
    hideLoading();
  }
}

// ===== EVENTS =====
searchForm.addEventListener("submit", e => {
  e.preventDefault();
  const q = searchInput.value.trim();
  if (!q) return;
  loadByCity(q, unitSelect.value);
});

unitSelect.addEventListener("change", () => {
  const city = currentEl.city.textContent?.trim() || "London";
  loadByCity(city, unitSelect.value);
});

// ===== INIT =====
loadByGeolocation(unitSelect.value);
