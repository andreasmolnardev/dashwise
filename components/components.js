export const components = {
    "city-select-coordinates": {
        html: /*html*/ `
        <div class="component includes-gap vertical">
            <label for="city-name-input">Enter City Name</label>
            <input type="text" id="city-name-input" placeholder="London" required onkeyup="
    
            const addPanelBtn = document.getElementById('add-panel-btn')

            if(this.value){
                //Unlock Send Button
             console.log('1')
                addPanelBtn.disabled = false
            } else {
             console.log('2')
                addPanelBtn.disabled = true
            }
        
            ">
        </div>
        `,
        css: "",

    }
}