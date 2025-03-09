export const panels = {
  Date: [
    {
      title: "Default",
      html: /*html*/`
        <label class="wrapper" for="date-simple-panel">
            <input type="radio" name="panel" id="date-simple-panel">
            <div class="month-day-words date item glass">
                <p>March 03</p>
            </div>
            <p class="description">Default</p>
        </label>
      `
    },
    {
      title: "Includes Weekday",
      html: /*html*/`
        <label class="wrapper" for="date-dense-panel">
            <input type="radio" name="panel" id="date-dense-panel">
            <div class="including-weekday date item glass">
                <p>Mon, Mar 3</p>
            </div>
            <p class="description">Includes Weekday</p>
        </label>
      `
    },
    {
      title: "Words",
      html: /*html*/`
        <label class="wrapper" for="date-full-panel">
            <input type="radio" name="panel" id="date-full-panel">
            <div class="including-weekday-full date item glass">
                <p>Monday, March 3</p>
            </div>
            <p class="description">Words.</p>
        </label>
      `
    },
    {
      title: "Numbers",
      html: /*html*/`
        <label class="wrapper" for="date-numberic-panel">
            <input type="radio" name="panel" id="date-numberic-panel">
            <div class="num-year-words date item glass">
                <p>12/3/2025</p>
            </div>
            <p class="description">Numbers.</p>
        </label>
      `
    }
  ],

  Weather: [
    {
      title: "Temp",
      html: /*html*/`
        <label class="wrapper" for="weather-temp-panel">
            <input type="radio" name="panel" id="weather-temp-panel">
            <div class="weather temp-simple item glass includes-gap">
                <i class="vf-ic_fluent_weather_sunny_24_filled"></i>
                <p>14°C</p>
            </div>
            <p class="description">Temp</p>
        </label>
      `
    },
    {
      title: "Temperature and City",
      html: /*html*/`
        <label class="wrapper" for="weather-temp-city-panel">
            <input type="radio" name="panel" id="weather-temp-city-panel">
            <div class="weather temp item glass includes-gap">
                <i class="vf-ic_fluent_weather_sunny_24_filled"></i>
                <p>14°C in London</p>
            </div>
            <p class="description">Temperature and City Name</p>
        </label>
      `
    },
    {
      title: "Comment",
      html: /*html*/`
        <label class="wrapper" for="weather-comment-panel">
            <input type="radio" name="panel" id="weather-comment-panel">
            <div class="brief weather item glass includes-gap">
                <i class="vf-ic_fluent_weather_sunny_24_filled"></i>
                <p>Sunny day ahead</p>
            </div>
            <p class="description">Comment</p>
        </label>
      `
    }
  ]
};
