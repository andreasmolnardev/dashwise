import { components } from "../components/components.js";
import { changeConfig } from "../config/change-config.js";
import { panelsInputElementJSON } from "./panels-input-json.js";

export function openPanelForm(panelId) {
  const selectChipPage = document.querySelector(".select-chip-page.item")
  selectChipPage.classList.add("customize")

  const wrapper = document.querySelector(`label.wrapper[for="${panelId}"]`);
  if (!wrapper) return;

  if (panelsInputElementJSON[panelId]) {
    const panelClone = wrapper.cloneNode(true);

    const radioInput = panelClone.querySelector('input[type="radio"]');
    if (radioInput) {
      radioInput.remove();
    }

    panelClone.classList.add('preview-panel', 'center', 'includes-gap', 'vertical');

    const previewContainer = document.getElementById('preview');
    previewContainer.innerHTML = "";

    previewContainer.appendChild(panelClone);

    panelClone.offsetWidth;

    panelClone.parentElement.classList.add('active');

    const editPanelForm = document.querySelector(".customize-panel-grid .edit")

    editPanelForm.innerHTML = ""


    if (panelsInputElementJSON[panelId].type = "component") {
      editPanelForm.insertAdjacentHTML("beforeend", /*html*/ `
       ${components[panelsInputElementJSON[panelId].instance].html}   
      `)
    } else if (panelsInputElementJSON[panelId].type == "raw") {

    }

    const cancelCustomizeBtn = document.getElementById("cancel-customize-panel-btn")
    cancelCustomizeBtn.addEventListener("click", () => {
      selectChipPage.classList.remove("customize")
      panelClone.parentElement.classList.remove('active');

    })

    const input = editPanelForm.querySelector("input")
    const addPanelBtn = document.getElementById("add-panel-btn")

    addPanelBtn.addEventListener("click", () => {
      addPanelToConfig(document.querySelector('[name = "active-panel-change"]:checked').id, panelId, input.value)

      selectChipPage.classList.remove("customize")
      panelClone.parentElement.classList.remove('active');


    })

  } else {
    //Add the panel directly
    addPanelToConfig(document.querySelector('[name = "active-panel-change"]:checked').id, panelId)
    selectChipPage.classList.remove("active")

  }




}

function addPanelToConfig(position, panel, value) {
  
  console.log({
    position, value, panel
  })
  changeConfig("panels/" + position, "add-or-overwrite", { type: panel, value: value });

  location.reload()
}