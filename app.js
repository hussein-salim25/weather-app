// ===== CONFIG =====
const API_KEY = "dcb0d27c63eb3a63b3d1b4c426160113"; // OpenWeatherMap
const TZDB_KEY = "S51IHEKE6S0W"; // TimeZoneDB

// ===== ELEMENTS =====
const $ = selector => document.querySelector(selector);
const loading = $("#loadingScreen");
const unitSelect = $("#unitSelect");
const searchForm = $("#searchForm");
const searchInput = $("#searchInput");
const bgvideo = $("#bgvideo");
const bgvideoSource = bgvideo?.querySelector("source");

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

function setBackgroundVideo(hour, weather) {
  if (!bgvideo || !bgvideoSource) return;

  let src = VIDEO_SOURCES.default;

  if (weather) {
    const w = weather.toLowerCase();
    if (w.includes("clear")) src = VIDEO_SOURCES.clear;
    else if (w.includes("cloud")) src = VIDEO_SOURCES.clouds;
    else if (w.includes("rain") || w.includes("drizzle")) src = VIDEO_SOURCES.rain;
    else if (w.includes("snow")) src = VIDEO_SOURCES.snow;
    else if (["mist","fog","haze","dust"].some(x => w.includes(x))) src = VIDEO_SOURCES.mist;
  }

  if (src === VIDEO_SOURCES.default) {
    if (hour >= 5 && hour < 17) src = VIDEO_SOURCES.morning;
    else if (hour >= 17 && hour < 20) src = VIDEO_SOURCES.evening;
    else src = VIDEO_SOURCES.night;
  }

  bgvideoSource.src = src;
  bgvideo.load();
  bgvideo.muted = true;
  bgvideo.play().catch(() => {});
  bgvideo.classList.remove("hidden");
}

const precipFromCurrent = curr => {
  const rain = curr.rain?.["1h"] ?? curr.rain ?? 0;
  const snow = curr.snow?.["1h"] ?? curr.snow ?? 0;
  return (typeof rain === "number" ? rain : 0) + (typeof snow === "number" ? snow : 0);
};

// ===== API =====
async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch: ${url}`);
  return res.json();
}

const geocodeCity = q => fetchJSON(`https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(q)}&limit=1&appid=${API_KEY}`)
  .then(data => {
    if (!data.length) throw new Error("City not found");
    const { lat, lon, country, name, state } = data[0];
    return { lat, lon, country, name, state };
  });

const getCurrent = (lat, lon, units="metric") => fetchJSON(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`);
const getForecast = (lat, lon, units="metric") => fetchJSON(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`);
const getTimeZone = (lat, lon) => fetchJSON(`https://api.timezonedb.com/v2.1/get-time-zone?key=${TZDB_KEY}&format=json&by=position&lat=${lat}&lng=${lon}`);

// ===== RENDER =====
function renderCurrent(current, place, units, tzName) {
  const dateFmt = new Intl.DateTimeFormat([], { timeZone: tzName, weekday: "short", month: "short", day: "numeric" });
  const timeFmt = new Intl.DateTimeFormat([], { timeZone: tzName, hour: "2-digit", minute: "2-digit" });

  const now = new Date();
  const sunrise = new Date(current.sys.sunrise * 1000);
  const sunset = new Date(current.sys.sunset * 1000);

  Object.assign(currentEl, {
    city: currentEl.city.textContent = place.name,
    country: currentEl.country.textContent = place.country || "",
    date: currentEl.date.textContent = dateFmt.format(now),
    time: currentEl.time.textContent = timeFmt.format(now)
  });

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
  currentEl.precip.textContent = precipFromCurrent(current) ? `${precipFromCurrent(current)} mm (last hr)` : "—";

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
    hourlyWrap.innerHTML += `
      <div class="hour">
        <div class="h">${timeFmt.format(dt)}</div>
        <img src="${iconUrl(ic)}" alt="">
        <div class="t">${Math.round(item.main.temp)}${tempUnit}</div>
      </div>
    `;
  });
}

function renderDaily(forecast, units, tzName) {
  dailyWrap.innerHTML = "";
  const tempUnit = units === "metric" ? "°C" : "°F";
  const dateFmt = new Intl.DateTimeFormat([], { timeZone: tzName, weekday: "short", month: "short", day: "numeric" });

  const byDay = forecast.list.reduce((acc, item) => {
    const dt = new Date(item.dt * 1000);
    const key = dt.toLocaleDateString("en-CA", { timeZone: tzName });
    acc[key] = acc[key] || [];
    acc[key].push(item);
    return acc;
  }, {});

  Object.entries(byDay).slice(0, 5).forEach(([dateStr, arr]) => {
    const temps = arr.map(a => a.main.temp);
    const min = Math.round(Math.min(...temps));
    const max = Math.round(Math.max(...temps));
    const noon = arr[Math.floor(arr.length / 2)];
    const ic = noon?.weather?.[0]?.icon ?? "01d";
    const date = new Date(dateStr + "T12:00:00");

    dailyWrap.innerHTML += `
      <div class="day">
        <div class="d">${dateFmt.format(date)}</div>
        <img src="${iconUrl(ic)}" alt="">
        <div><span class="hi">${max}${tempUnit}</span> / <span class="lo">${min}${tempUnit}</span></div>
      </div>
    `;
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
