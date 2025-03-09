import { getConfig } from "./get.js";

export function changeConfig(path, type, value) {
    let CONFIG_JSON = getConfig();
    let keys = path.split("/");
    let lastKey = keys.pop();
    let target = CONFIG_JSON;

    for (let key of keys) {
        if (!(key in target)) {
            target[key] = {};
        }
        target = target[key];
    }

    if (type === "add") {
        if (Array.isArray(target[lastKey])) {
            target[lastKey].push(value);
        } else if (typeof target[lastKey] === "object" && target[lastKey] !== null) {
            Object.assign(target[lastKey], value);
        } else {
            target[lastKey] = value;
        }
    } else if (type === "add-or-overwrite") {
        if (typeof target[lastKey] === "object" && target[lastKey] !== null) {
            for (let key in value) {
                target[lastKey][key] = value[key];
            }
        } else {
            target[lastKey] = value;
        }
    } else if (type === "edit") {
        if (lastKey in target) {
            target[lastKey] = value;
        }
    } else if (type === "delete") {
        if (lastKey in target) {
            delete target[lastKey];
        }
    }
    
    window.config = CONFIG_JSON;
    localStorage.setItem("config", JSON.stringify(CONFIG_JSON));
}
