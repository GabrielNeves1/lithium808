Engine.loadFontAs("{PROJECT_FOLDER}fonts/NextSphereRegular.otf", "Next Regular");
Engine.loadFontAs("{PROJECT_FOLDER}fonts/NextSphereBold.otf", "Next Bold");
Engine.loadFontAs("{PROJECT_FOLDER}fonts/LEDLCD.ttf", "LEDLCD");
Engine.loadFontAs("{PROJECT_FOLDER}fonts/MonaSans-Bold.ttf", "MonaSans-Bold");
Engine.loadFontAs("{PROJECT_FOLDER}fonts/MonaSans-Regular.ttf", "MonaSans-Regular");

// ================== Escala de fonte por sistema ==================
//
// No macOS o mesmo tamanho de fonte aparece MAIOR que no Windows (o texto é
// desenhado de outro jeito em cada sistema). Para a interface ficar igual nos
// dois, todo tamanho de fonte do projeto passa por este fator.
//
// É o ÚNICO número a ajustar. Ele é calibrado uma vez, no Mac, comparando com
// um print do Windows. No Windows o fator é 1.0: nada muda.
const var FONT_SCALE = Engine.getOS() == "OSX" ? 0.88 : 1.0;   // ajuste fino no Mac

// Use em todo tamanho de fonte escrito em script: g.setFont("X", fs(12.0)).
inline function fs(px)
{
	return px * FONT_SCALE;
}

// Aplica o fator aos componentes criados no Interface Designer (labels,
// combo boxes, viewports), cujo "fontSize" fica salvo no preset e não nos .js.
// Chame UMA vez, no fim do onInit, ANTES de include("PaeLicense.js").
//
// Só roda no plugin exportado: no editor do HISE o valor alterado fica
// guardado no componente e seria multiplicado de novo a cada compilação
// (e iria para o preset ao salvar).
inline function applyFontScale()
{
	if (FONT_SCALE == 1.0 || Engine.isHISE())
		return;

	local list = Content.getAllComponents(".*");
	local size = 0;

	for (c in list)
	{
		// só label, combo box e viewport têm "fontSize"
		if (c.getAllProperties().contains("fontSize"))
		{
			size = c.get("fontSize");

			if (size > 0)
				c.set("fontSize", size * FONT_SCALE);
		}
	}
}
