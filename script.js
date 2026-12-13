// ===== 3. TOOLS (THE HANDS) =====

async function handleTools(text) {
  const t = text.toLowerCase().trim();

  // 1. TIME
  if (
    /\btime\b/.test(t) ||
    t.includes("టైమ్") ||
    t.includes("సమయం")
  ) {
    return "The time is " +
      new Date().toLocaleTimeString() +
      ", Boss.";
  }

  // 2. WEATHER
  if (
    t.includes("weather") ||
    t.includes("వాతావరణం")
  ) {
    if (!navigator.geolocation) {
      return "Location is not supported by your browser, Boss.";
    }

    return await new Promise(resolve => {
      navigator.geolocation.getCurrentPosition(
        async position => {
          try {
            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;

            const url =
              `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,wind_speed_10m&timezone=auto`;

            const response = await fetch(url);
            const data = await response.json();

            if (!response.ok || !data.current) {
              throw new Error("Weather unavailable");
            }

            resolve(
              `The current temperature is ${data.current.temperature_2m} degrees Celsius. ` +
              `Wind speed is ${data.current.wind_speed_10m} km/h, Boss.`
            );

          } catch (error) {
            resolve("Weather service error, Boss.");
          }
        },

        () => {
          resolve("Please allow location permission to check the weather, Boss.");
        },
        { enableHighAccuracy: false, timeout: 10000 }
      );
    });
  }

  // 3. TIMER
  const timerMatch = t.match(
    /(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)/
  );

  if (
    (t.includes("timer") || t.includes("టైమర్")) &&
    timerMatch
  ) {
    const amount = parseInt(timerMatch[1], 10);
    const unit = timerMatch[2];

    if (amount <= 0 || amount > 86400) {
      return "Please choose a timer between 1 second and 24 hours, Boss.";
    }

    const factor =
      /^(hours?|hrs?)/.test(unit) ? 3600000 :
      /^(seconds?|secs?)/.test(unit) ? 1000 :
      60000;

    const duration = amount * factor;

    setTimeout(() => {
      speak("Your timer is complete, Boss!");
    }, duration);

    return `Timer set for ${amount} ${unit}, Boss.`;
  }

  // 4. TRANSLATE ENGLISH TO TELUGU
  if (t.startsWith("translate")) {
    const query = text
      .replace(/^translate\s*(this\s*)?/i, "")
      .trim() || "Hello";

    try {
      const url =
        "https://api.mymemory.translated.net/get?q=" +
        encodeURIComponent(query) +
        "&langpair=en|te";

      const response = await fetch(url);
      const data = await response.json();

      const translation = data.responseData?.translatedText;

      if (!response.ok || !translation) {
        throw new Error("Translation unavailable");
      }

      return "In Telugu: " + translation;

    } catch (error) {
      return "Translation service error, Boss.";
    }
  }

  // 5. YOUTUBE SEARCH
  if (
    t.startsWith("play ") ||
    t.startsWith("youtube ")
  ) {
    const query = text
      .replace(/^(play|youtube)(\s+search)?\s*/i, "")
      .trim();

    if (query) {
      const url =
        "https://www.youtube.com/results?search_query=" +
        encodeURIComponent(query);

      window.open(url, "_blank");

      return "Searching YouTube for " + query + ", Boss.";
    }
  }

  // No matching tool
  return null;
}
