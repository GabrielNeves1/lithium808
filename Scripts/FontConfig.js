Engine.loadFontAs("{PROJECT_FOLDER}fonts/NextSphereRegular.otf", "Next Regular");
Engine.loadFontAs("{PROJECT_FOLDER}fonts/NextSphereBold.otf", "Next Bold");
Engine.loadFontAs("{PROJECT_FOLDER}fonts/LEDLCD.ttf", "LEDLCD");
Engine.loadFontAs("{PROJECT_FOLDER}fonts/MonaSans-Bold.ttf", "MonaSans-Bold");
Engine.loadFontAs("{PROJECT_FOLDER}fonts/MonaSans-Regular.ttf", "MonaSans-Regular");

// ================== Escala de fonte por sistema ==================
//
// A diferença de tamanho entre macOS e Windows vinha dos arquivos MonaSans-Bold.ttf
// e MonaSans-Regular.ttf: cada sistema mede a altura da fonte por uma tabela
// diferente do arquivo (Windows: OS/2 winAscent+winDescent = 1228; macOS: hhea
// ascender+descender = 967), e nessas duas fontes as tabelas não batiam, então o
// Mac desenhava o texto 1,27x maior. Os dois .ttf foram corrigidos (hhea igual ao
// OS/2), e as outras fontes do projeto já tinham as duas tabelas iguais.
//
// Por isso o fator fica em 1.0 nos dois sistemas. Ele continua aqui só para um
// ajuste fino geral no Mac, se for preciso: é o ÚNICO número a mexer.
const var FONT_SCALE = Engine.getOS() == "OSX" ? 1.0 : 1.0;   // ajuste fino no Mac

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
