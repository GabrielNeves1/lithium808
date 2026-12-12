const var btnNext = Content.getComponent("btnNext");
const var btnPrev = Content.getComponent("btnPrev");

// Botão "Avançar"
inline function onBtnNextControl(component, value)
{
    if (value)
    {
        local currentIndex = cmbSampleMap1.getValue();  // Índice atual do ComboBox
        local maxIndex = sampleMaps.length;            // Total de itens no ComboBox

        if (currentIndex < maxIndex)
        {
            cmbSampleMap1.setValue(currentIndex + 1);  // Avança para o próximo item
        }
        else
        {
            cmbSampleMap1.setValue(1);                 // Volta ao primeiro item se atingir o último
        }
        
        cmbSampleMap1.changed(); // Força a execução do callback do ComboBox
    }
}
btnNext.setControlCallback(onBtnNextControl);

// Botão "Voltar"
inline function onBtnPrevControl(component, value)
{
    if (value)
    {
        local currentIndex = cmbSampleMap1.getValue();  // Índice atual do ComboBox
        local maxIndex = sampleMaps.length;            // Total de itens no ComboBox

        if (currentIndex > 1)
        {
            cmbSampleMap1.setValue(currentIndex - 1);  // Retrocede para o item anterior
        }
        else
        {
            cmbSampleMap1.setValue(maxIndex);          // Vai para o último item se atingir o primeiro
        }
        
        cmbSampleMap1.changed(); // Força a execução do callback do ComboBox
    }
}
btnPrev.setControlCallback(onBtnPrevControl);

// Callback do ComboBox para carregar o Sample Map
cmbSampleMap1.setControlCallback(oncmbSampleMap1Control);
