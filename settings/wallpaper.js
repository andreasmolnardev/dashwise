import { changeConfig } from "../config/change-config.js";

export function changeWallpaper(url) {
    url = "https://" + url.replace("https://", "")

    checkImageUrl(url).then(() => {
        console.log("editing config")
        changeConfig("appearanceSettings/backgroundUrl", "edit", url)

        location.reload();
    }).catch(() => {
        alert("Please enter a valid URL")
    })

}

function checkImageUrl(url) {
    return new Promise((resolve, reject) => {
         const wallpaper = new Image();

        wallpaper.onload = function () {
            resolve()
        };

        wallpaper.onerror = function () {
            reject()
        };

        wallpaper.src = url;
    })
}