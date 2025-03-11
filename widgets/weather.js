export async function getWeather(city) {
    try {
      // Build the URL with the custom format string.
      // The labels make the output easier to destructure.
      const url = `https://wttr.in/${encodeURIComponent(city)}?format=c:+%C+t:+%t+D:+%D+S:+%S+s:+%s+d:+%d+t:+%T`;
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch weather: ${response.statusText}`);
      }
      
      const data = (await response.text()).trim();
      // Example response:
      // "c: Fog t: +7°C D: 06:40:15 S: 07:12:14 s: 18:49:37 d: 19:21:41 t: 15:37:14+0100"
      
      // Use a regular expression to extract the required fields:
      //
      //   c:\s*(.*?)\s+     --> weather condition
      //   t:\s*(.*?)\s+     --> temperature
      //   D:\s*.*?\s+       --> skip dawn field (we don't need it)
      //   S:\s*(.*?)\s+     --> sunrise time
      //   s:\s*(.*?)\s+     --> sunset time
      //   d:\s*.*?\s+       --> skip dusk field
      //   t:\s*(.*)$        --> current local time (with timezone)
      const regex = /c:\s*(.*?)\s+t:\s*(.*?)\s+D:\s*.*?\s+S:\s*(.*?)\s+s:\s*(.*?)\s+d:\s*.*?\s+t:\s*(.*)$/;
      const match = data.match(regex);
      if (!match || match.length < 6) {
        throw new Error("Unexpected weather format");
      }
      
      const [, weather, temp, sunrise, sunset, currentTimeRaw] = match;
      
      // Remove timezone information from current time.
      // Assume currentTimeRaw is like "15:37:14+0100" and we only need the first 8 characters.
      const currentTime = currentTimeRaw.substring(0, 8);
      
      // Helper function: converts a time string in HH:MM:SS into seconds since midnight.
      const timeToSeconds = timeStr => {
        const [hours, minutes, seconds] = timeStr.split(":").map(Number);
        return hours * 3600 + minutes * 60 + seconds;
      };
      
      const sunriseSec = timeToSeconds(sunrise);
      const sunsetSec = timeToSeconds(sunset);
      const currentSec = timeToSeconds(currentTime);
      
      // Determine if current time is between sunrise and sunset.
      const isDay = currentSec >= sunriseSec && currentSec <= sunsetSec;

      return {
        location: city,
        weather,
        temp,
        unit: temp.includes("°F") ? "F" : "C",
        isDay,
      };
      
    } catch (error) {
      console.error(error);
      return { error: "Unable to retrieve weather data" };
    }
  }

  window.getWeather = getWeather
  