// Referência ao Sampler
const var Sampler1 = Synth.getChildSynth("Sampler1");

// Obter lista bruta de SampleMaps
const var rawSampleMaps = Sampler.getSampleMapList();

// Copiar e ordenar
const var sampleMaps = [];

for (m in rawSampleMaps)
    sampleMaps.push(m);

// Ordenar numericamente pelos prefixos
Engine.sortWithFunction(sampleMaps, function(a, b)
{
    var numA = parseInt(a.split("_")[0]);
    var numB = parseInt(b.split("_")[0]);
    return numA - numB;
});

// Criar string manualmente com \n
var comboItems = "";

for (s in sampleMaps)
    comboItems += s + "\n";

// Remover \n final
if (comboItems.length > 0)
    comboItems = comboItems.substring(0, comboItems.length - 1);

// ComboBox
const var cmbSampleMap1 = Content.getComponent("cmbSampleMap1");
cmbSampleMap1.set("items", comboItems);

// Callback
inline function oncmbSampleMap1Control(component, value)
{
    if (value > 0)
        Sampler1.asSampler().loadSampleMap(sampleMaps[value - 1]);
}

cmbSampleMap1.setControlCallback(oncmbSampleMap1Control);
