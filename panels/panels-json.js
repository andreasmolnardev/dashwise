export const panels = {
  Date: [
    {
      title: "date-simple-panel",
      description: "Default",
      html: /*html*/`
        <label class="wrapper" for="date-simple-panel">
            <input type="radio" name="panel" id="date-simple-panel">
            <div class="month-day-words date item glass">
                <p>March 03</p>
            </div>
            <p class="description">Default</p>
        </label>
      `,
      functionCall: /*js*/`
      document.querySelector( '.' + panel.replace('panel', 'chip') + ' .month-day-words.date.item p').textContent = getDate({month: 'short', day: 'numeric' });
      `,
      outputValues: {
        'info': '.month-day-words.date.item p'
      }
    },
    {
      title: "date-dense-panel",
      description: "Includes Weekday",
      html: /*html*/`
        <label class="wrapper" for="date-dense-panel">
            <input type="radio" name="panel" id="date-dense-panel">
            <div class="including-weekday date item glass">
                <p>Mon, Mar 3</p>
            </div>
            <p class="description">Includes Weekday</p>
        </label>
      `,
      functionCall: /*js*/`
      document.querySelector( '.' + panel.replace('panel', 'chip') + ' .including-weekday.date.item p').textContent = getDate({ weekday: 'short', month: 'short', day: 'numeric' });
      `,
      outputValues: {
        'info': '.including-weekday.date.item p'
      }
    },
    {
      title: "date-full-panel",
      description: "Words",
      html: /*html*/`
        <label class="wrapper" for="date-full-panel">
            <input type="radio" name="panel" id="date-full-panel">
            <div class="including-weekday-full date item glass">
                <p>Monday, March 3</p>
            </div>
            <p class="description">Words.</p>
        </label>
      `,
      outputValues: {
        'info': '.including-weekday-full.date.item p'
      }
    },
    {
      title: "date-numberic-panel",
      description: "Numbers",
      html: /*html*/`
        <label class="wrapper" for="date-numberic-panel">
            <input type="radio" name="panel" id="date-numberic-panel">
            <div class="num-year-words date item glass">
                <p>12/3/2025</p>
            </div>
            <p class="description">Numbers.</p>
        </label>
      `,
      outputValues: {
        'info': '.num-year-words.date.item p'
      }
    }
  ],

  Weather: [
    {
      title: "weather-temp-panel",
      description: "Temp",
      html: /*html*/`
        <label class="wrapper" for="weather-temp-panel">
            <input type="radio" name="panel" id="weather-temp-panel">
            <div class="weather temp-simple item glass includes-gap">
                <i class="vf-ic_fluent_weather_sunny_24_filled"></i>
                <p>14°C</p>
            </div>
            <p class="description">Temp</p>
        </label>
      `,
      inputValues: {
        'weather-city': 'city'
      },
      functionCall: /*js*/ `
      

        getWeather(city).then(weather => {
          console.log(weather);
          const weatherIcon = document.querySelector( '.' + panel.replace('panel', 'chip') + ' .temp-simple.weather.item i');
      
          if (!weatherIcon) return;
      
          switch (weather.weather.toLowerCase()) {
              case "partly cloudy":
                  weatherIcon.classList = "vf-ic_fluent_weather_partly_cloudy_day_24_filled";
                  break;
              case "cloudy":
              case "overcast":
                  weatherIcon.classList = "vf-ic_fluent_weather_cloudy_24_filled";
                  break;
              case "clear":
                  weatherIcon.classList = "vf-ic_fluent_weather_sunny_24_filled";
                  break;
              case "sunny":
                  weatherIcon.classList = "vf-ic_fluent_weather_sunny_24_filled";
                  break;
              case "light snow":
              case "light snow, blowing snow":
              case "light snow, low drifting snow":
                  weatherIcon.classList = "vf-ic_fluent_weather_snow_24_filled";
                  break;
              case "shower in vicinity":
              case "light rain shower":
                  weatherIcon.classList = "vf-ic_fluent_weather_showers_day_24_filled";
                  break;
              case "light freezing rain":
                  weatherIcon.classList = "vf-ic_fluent_weather_drizzle_24_filled";
                  break;
              case "freezing fog":
                  weatherIcon.classList = "vf-ic_fluent_weather_fog_24_filled";
                  break;
              case "heavy snow":
                  weatherIcon.classList = "vf-ic_fluent_weather_snow_24_filled";
                  break;
              case "light rain":
              case "rain":
                  weatherIcon.classList = "vf-ic_fluent_weather_rain_24_filled";
                  break;
              case "haze":
                  weatherIcon.classList = "vf-ic_fluent_weather_haze_24_filled";
                  break;
              case "fog":
                  weatherIcon.classList = "vf-ic_fluent_weather_fog_24_filled";
                  break;
              case "smoke":
                  weatherIcon.classList = "vf-ic_fluent_weather_smoke_24_filled";
                  break;
              case "heavy rain":
                  weatherIcon.classList = "vf-ic_fluent_weather_rain_showers_day_24_filled";
                  break;
              default:
                  weatherIcon.classList = "vf-ic_fluent_weather_partly_cloudy_day_24_filled";
                  break;
          }

          const weatherInfo = document.querySelector('.' + panel.replace('panel', 'chip') + " .temp-simple.weather.item p")
          weatherInfo.textContent = weather.temp.replace("+", "");
      });
      
      `,
      outputValues: {
        'icon': '.temp-simple.weather.item i',
        'info': '.temp-simple.weather.item p'
      }
    },
    {
      title: "weather-temp-city-panel",
      description: "Temperature and City Name",
      html: /*html*/`
        <label class="wrapper" for="weather-temp-city-panel">
            <input type="radio" name="panel" id="weather-temp-city-panel">
            <div class="weather temp item glass includes-gap">
                <i class="vf-ic_fluent_weather_sunny_24_filled"></i>
                <p>19°C in London</p>
            </div>
            <p class="description">Temperature and City Name</p>
        </label>
      `,
      inputValues: {
        'weather-city': 'city'
      },
      functionCall: /*js*/ `
      

        getWeather(city).then(weather => {
          console.log(weather);
          const weatherIcon = document.querySelector( '.' + panel.replace('panel', 'chip') + ' .temp.weather.item i');
      
          if (!weatherIcon) return;
      
          switch (weather.weather.toLowerCase()) {
              case "partly cloudy":
                  weatherIcon.classList = "vf-ic_fluent_weather_partly_cloudy_day_24_filled";
                  break;
              case "cloudy":
              case "overcast":
                  weatherIcon.classList = "vf-ic_fluent_weather_cloudy_24_filled";
                  break;
              case "clear":
                if (!weather.isDay) {
                  weatherIcon.classList = "vf-ic_fluent_weather_moon_24_filled";
                } else {
                  weatherIcon.classList = "vf-ic_fluent_weather_sunny_24_filled";
                }
                  break;
              case "sunny":
                  weatherIcon.classList = "vf-ic_fluent_weather_sunny_24_filled";
                  break;
              case "light snow":
              case "light snow, blowing snow":
              case "light snow, low drifting snow":
                  weatherIcon.classList = "vf-ic_fluent_weather_snow_24_filled";
                  break;
              case "shower in vicinity":
              case "light rain shower":
                  weatherIcon.classList = "vf-ic_fluent_weather_showers_day_24_filled";
                  break;
              case "light freezing rain":
                  weatherIcon.classList = "vf-ic_fluent_weather_drizzle_24_filled";
                  break;
              case "freezing fog":
                  weatherIcon.classList = "vf-ic_fluent_weather_fog_24_filled";
                  break;
              case "heavy snow":
                  weatherIcon.classList = "vf-ic_fluent_weather_snow_24_filled";
                  break;
              case "light rain":
              case "rain":
                  weatherIcon.classList = "vf-ic_fluent_weather_rain_24_filled";
                  break;
              case "haze":
                  weatherIcon.classList = "vf-ic_fluent_weather_haze_24_filled";
                  break;
              case "fog":
                  weatherIcon.classList = "vf-ic_fluent_weather_fog_24_filled";
                  break;
              case "smoke":
                  weatherIcon.classList = "vf-ic_fluent_weather_smoke_24_filled";
                  break;
              case "heavy rain":
                  weatherIcon.classList = "vf-ic_fluent_weather_rain_showers_day_24_filled";
                  break;
              default:
                  weatherIcon.classList = "vf-ic_fluent_weather_partly_cloudy_day_24_filled";
                  break;
          }

          const weatherInfo = document.querySelector('.' + panel.replace('panel', 'chip') + " .temp.weather.item p")
          weatherInfo.textContent = weather.temp.replace("+", "") + " in " + weather.location 
      });
      
      `,
      outputValues: {
        'icon': '.temp.weather.item i',
        'info': '.temp.weather.item p'
      }
    },
    {
      title: "weather-comment-panel",
      description: "Comment",
      html: /*html*/`
        <label class="wrapper" for="weather-comment-panel">
            <input type="radio" name="panel" id="weather-comment-panel">
            <div class="brief weather item glass includes-gap">
                <i class="vf-ic_fluent_weather_sunny_24_filled"></i>
                <p>Sunny day ahead</p>
            </div>
            <p class="description">Comment</p>
        </label>
      `,
      inputValues: {
        'weather-city': 'city'
      },
      functionCall: /*js*/ `
      console.log(weather);
          const weatherIcon = document.querySelector( '.' + panel.replace('panel', 'chip') + ' .temp.weather.item i');
      
          if (!weatherIcon) return;
      
          switch (weather.weather.toLowerCase()) {
              case "partly cloudy":
                  weatherIcon.classList = "vf-ic_fluent_weather_partly_cloudy_day_24_filled";
                  break;
              case "cloudy":
              case "overcast":
                  weatherIcon.classList = "vf-ic_fluent_weather_cloudy_24_filled";
                  break;
              case "clear":
                if (!weather.isDay) {
                  weatherIcon.classList = "vf-ic_fluent_weather_moon_24_filled";
                } else {
                  weatherIcon.classList = "vf-ic_fluent_weather_sunny_24_filled";
                }
                  break;
              case "sunny":
                  weatherIcon.classList = "vf-ic_fluent_weather_sunny_24_filled";
                  break;
              case "light snow":
              case "light snow, blowing snow":
              case "light snow, low drifting snow":
                  weatherIcon.classList = "vf-ic_fluent_weather_snow_24_filled";
                  break;
              case "shower in vicinity":
              case "light rain shower":
                  weatherIcon.classList = "vf-ic_fluent_weather_showers_day_24_filled";
                  break;
              case "light freezing rain":
                  weatherIcon.classList = "vf-ic_fluent_weather_drizzle_24_filled";
                  break;
              case "freezing fog":
                  weatherIcon.classList = "vf-ic_fluent_weather_fog_24_filled";
                  break;
              case "heavy snow":
                  weatherIcon.classList = "vf-ic_fluent_weather_snow_24_filled";
                  break;
              case "light rain":
              case "rain":
                  weatherIcon.classList = "vf-ic_fluent_weather_rain_24_filled";
                  break;
              case "haze":
                  weatherIcon.classList = "vf-ic_fluent_weather_haze_24_filled";
                  break;
              case "fog":
                  weatherIcon.classList = "vf-ic_fluent_weather_fog_24_filled";
                  break;
              case "smoke":
                  weatherIcon.classList = "vf-ic_fluent_weather_smoke_24_filled";
                  break;
              case "heavy rain":
                  weatherIcon.classList = "vf-ic_fluent_weather_rain_showers_day_24_filled";
                  break;
              default:
                  weatherIcon.classList = "vf-ic_fluent_weather_partly_cloudy_day_24_filled";
                  break;
          }

          const weatherInfo = document.querySelector('.' + panel.replace('panel', 'chip') + " .temp.weather.item p")
          weatherInfo.textContent = weather.weather;
      `,
      outputValues: {
        'icon': '.brief.weather.item i',
        'comment': '.brief.weather.item p'
      }
    }
  ]
};
