export function openPanelForm(panelId){
    const selectChipPage = document.querySelector(".select-chip-page.item")
    selectChipPage.classList.add("customize")

    const wrapper = document.querySelector(`label.wrapper[for="${panelId}"]`);
    if (!wrapper) return;
    
    const panelClone = wrapper.cloneNode(true);
    
    const radioInput = panelClone.querySelector('input[type="radio"]');
    if (radioInput) {
      radioInput.remove();
    }
    
    panelClone.classList.add('preview-panel');
    
    const previewContainer = document.getElementById('preview');
    previewContainer.innerHTML = "";
    
    previewContainer.appendChild(panelClone);
    
    panelClone.offsetWidth;
    
    panelClone.classList.add('active');
}