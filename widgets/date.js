export function getDate(options) {
    return new Date().toLocaleDateString('en-US', options);
}

window.getDate = getDate;
