// ===== CONFIG =====
// Use your keys; these are the ones you shared. Replace with your own if needed.
const API_KEY = "dcb0d27c63eb3a63b3d1b4c426160113"; // OpenWeatherMap
const TZDB_KEY = "S51IHEKE6S0W"; // TimeZoneDB

// ===== ELEMENTS =====
const $ = s => document.querySelector(s);
const loading = $("#loadingScreen");
const unitSelect = $("#unitSelect");
const searchForm = $("#searchForm");
const searchInput = $("#searchInput");
const bgvideo = $("#bgvideo");
const bgvideoSource = $("#bgvideoSource");

const currentEl = {
  city: $(".city"),
  country: $(".country"),
  date: $(".date"),
  time: $(".time"),
  icon: $(".icon"),
  temp: $(".temp"),
  cond: $(".cond"),
  wind: $(".wind"),
  humidity: $(".humidity"),
  pressure: $(".pressure"),
  sunrise: $(".sunrise"),
  sunset: $(".sunset"),
  feels: $(".feels"),
  precip: $(".precip"),
};

const hourlyWrap = $("#hourly");
const dailyWrap = $("#daily");

// ===== HELPERS =====
const showLoading = () => loading.classList.remove("hidden");
const hideLoading = () => loading.classList.add("hidden");
const iconUrl = code => `https://openweathermap.org/img/wn/${code}@2x.png`;
const debounce = (fn, delay = 500) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), delay); }; };

// Background video sources (place your mp4s under ./assets/bg-videos/)
const VIDEO_SOURCES = {
  clear: "./assets/bg-videos/0_Blue_Sky_3840x2160.mp4",
  clouds: "./assets/bg-videos/0_Clouds_Sky_3840x2160.mp4",
  rain: "./assets/bg-videos/458370_City_Town_3840x2160.mp4",
  snow: "./assets/bg-videos/6477942_Snow_Winter_3840x2160.mp4",
  mist: "./assets/bg-videos/5727_Dust_Particles_1920x1080.mp4",
  evening: "./assets/bg-videos/4778474_Downtown_City_3840x2160.mp4",
  night: "./assets/bg-videos/7031039_Above_Abstract_3840x2160.mp4",
  morning: "./assets/bg-videos/0_Blue_Sky_3840x2160.mp4",
  default: "./assets/bg-videos/7031039_Above_Abstract_3840x2160.mp4",
};

let currentBg = "";
function setBackgroundVideo(hour, weather) {
  if (!bgvideo || !bgvideoSource) return;

  let src = VIDEO_SOURCES.default;
  if (weather) {
    const w = String(weather).toLowerCase();
    if (w.includes("clear")) src = VIDEO_SOURCES.clear;
    else if (w.includes("cloud")) src = VIDEO_SOURCES.clouds;
    else if (w.includes("rain") || w.includes("drizzle")) src = VIDEO_SOURCES.rain;
    else if (w.includes("snow")) src = VIDEO_SOURCES.snow;
    else if (["mist","fog","haze","dust","smoke","sand","ash"].some(x => w.includes(x))) src = VIDEO_SOURCES.mist;
  }
  if (src === VIDEO_SOURCES.default) {
    if (hour >= 5 && hour < 17) src = VIDEO_SOURCES.morning;
    else if (hour >= 17 && hour < 20) src = VIDEO_SOURCES.evening;
    else src = VIDEO_SOURCES.night;
  }
  if (currentBg === src) return;
  currentBg = src;

  bgvideo.classList.add("hidden");
  bgvideoSource.src = src;
  bgvideo.load();
  bgvideo.oncanplaythrough = () => {
    bgvideo.classList.remove("hidden");
    bgvideo.play().catch(() => {});
  };
}

const precipFromCurrent = curr => {
  const rain = curr.rain?.["1h"] ?? curr.rain ?? 0;
  const snow = curr.snow?.["1h"] ?? curr.snow ?? 0;
  return (typeof rain === "number" ? rain : 0) + (typeof snow === "number" ? snow : 0);
};

// ===== API CALLS =====
async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch: ${url}`);
  return res.json();
}

const geocodeCity = async q => {
  const data = await fetchJSON(`https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(q)}&limit=1&appid=${API_KEY}`);
  if (!data.length) throw new Error("City not found");
  const { lat, lon, country, name, state } = data[0];
  return { lat, lon, country, name, state };
};

const getCurrent = (lat, lon, units="metric") =>
  fetchJSON(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`);

const getForecast = (lat, lon, units="metric") =>
  fetchJSON(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`);

const getTimeZone = (lat, lon) =>
  fetchJSON(`https://api.timezonedb.com/v2.1/get-time-zone?key=${TZDB_KEY}&format=json&by=position&lat=${lat}&lng=${lon}`);

// ===== RENDER =====
function renderCurrent(current, place, units, tzName) {
  // Restart animation on update
  const card = document.querySelector(".current");
  card.classList.remove("fade-in-up"); void card.offsetWidth; card.classList.add("fade-in-up");

  const dateFmt = new Intl.DateTimeFormat([], { timeZone: tzName, weekday: "short", month: "short", day: "numeric" });
  const timeFmt = new Intl.DateTimeFormat([], { timeZone: tzName, hour: "2-digit", minute: "2-digit", hour12: false });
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
  const timeFmt = new Intl.DateTimeFormat([], { timeZone: tzName, hour: "2-digit", minute: "2-digit", hour12: false });

  forecast.list.slice(0, 8).forEach((item, idx) => {
    const dt = new Date(item.dt * 1000);
    const ic = item.weather?.[0]?.icon ?? "01d";
    const temp = Math.round(item.main.temp);

    const el = document.createElement("div");
    el.className = "hour fade-in-up";
    el.style.animationDelay = `${idx * 0.08}s`; // stagger
    el.innerHTML = `
      <div class="forecast-left">
        <span class="label">${timeFmt.format(dt)}</span>
        <img src="${iconUrl(ic)}" alt="">
      </div>
      <div class="forecast-right">
        <span>${temp}${tempUnit}</span>
      </div>
    `;
    hourlyWrap.appendChild(el);
  });
}

function renderDaily(forecast, units, tzName) {
  dailyWrap.innerHTML = "";
  const tempUnit = units === "metric" ? "°C" : "°F";
  const dateFmt = new Intl.DateTimeFormat([], { timeZone: tzName, weekday: "short", month: "short", day: "numeric" });

  const byDay = forecast.list.reduce((acc, item) => {
    const dt = new Date(item.dt * 1000);
    const key = dt.toLocaleDateString("en-CA", { timeZone: tzName });
    (acc[key] ||= []).push(item);
    return acc;
  }, {});

  Object.entries(byDay).slice(0, 5).forEach(([dateStr, arr], idx) => {
    const temps = arr.map(a => a.main.temp);
    const min = Math.round(Math.min(...temps));
    const max = Math.round(Math.max(...temps));
    const noon = arr[Math.floor(arr.length / 2)];
    const ic = noon?.weather?.[0]?.icon ?? "01d";
    const date = new Date(dateStr + "T12:00:00");

    const el = document.createElement("div");
    el.className = "day fade-in-up";
    el.style.animationDelay = `${idx * 0.1}s`; // stagger
    el.innerHTML = `
      <div class="forecast-left">
        <span class="label">${dateFmt.format(date)}</span>
        <img src="${iconUrl(ic)}" alt="">
      </div>
      <div class="forecast-right">
        <span class="hi">${max}${tempUnit}</span> /
        <span class="lo">${min}${tempUnit}</span>
      </div>
    `;
    dailyWrap.appendChild(el);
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
  } finally { hideLoading(); }
}

async function loadByGeolocation(units) {
  showLoading();
  try {
    const pos = await new Promise((res, rej) =>
      navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 10000 })
    );
    const { latitude: lat, longitude: lon } = pos.coords;
    const place = await fetchJSON(`https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${API_KEY}`)
      .then(data => data?.[0] ?? { name: "Your Location", country: "" });
    const [current, forecast, tzData] = await Promise.all([
      getCurrent(lat, lon, units),
      getForecast(lat, lon, units),
      getTimeZone(lat, lon)
    ]);
    renderCurrent(current, place, units, tzData.zoneName);
    renderHourly(forecast, units, tzData.zoneName);
    renderDaily(forecast, units, tzData.zoneName);
  } catch (err) {
    // Smarter fallback: IP → London
    if (err?.code === err?.PERMISSION_DENIED) {
      console.warn("Geolocation denied, falling back to IP-based location.", err);
      await loadByIP(units);
      return;
    }
    if (err?.code === err?.TIMEOUT) {
      console.warn("Geolocation timeout, falling back to IP-based location.", err);
      await loadByIP(units);
      return;
    }
    console.warn("Geolocation failed, falling back to IP-based location.", err);
    await loadByIP(units);
  } finally { hideLoading(); }
}

// Fallback to IP-based city (no key)
async function loadByIP(units) {
  try {
    const ipData = await fetchJSON("https://ipapi.co/json/");
    const city = ipData?.city || "London";
    await loadByCity(city, units);
  } catch (e) {
    console.warn("IP lookup failed, falling back to London.", e);
    await loadByCity("London", units);
  }
}

// ===== EVENTS =====
const debouncedSearch = debounce(() => {
  const q = searchInput.value.trim();
  if (!q) return;
  loadByCity(q, unitSelect.value);
}, 600);

searchForm.addEventListener("submit", e => { e.preventDefault(); debouncedSearch(); });
unitSelect.addEventListener("change", () => {
  const city = currentEl.city.textContent?.trim() || "London";
  loadByCity(city, unitSelect.value);
});

// ===== INIT =====
loadByGeolocation(unitSelect.value);
