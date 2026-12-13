/*
 * PaeLicense v3 — overlay de licença da Pro Audio Elements para plugins HISE.
 * Mesmas telas, textos e regras do módulo JUCE pae_license (pae-licensing/plugin/juce):
 *
 *   not activated   Email, Password (com olho para mostrar o que foi digitado), Activate,
 *                   Forgot password?, No internet on this computer
 *                   (e-mail lembrado em account.json → campo preenchido, foco na senha,
 *                   "Use a different account")
 *   licença cheia   lista os computadores ativos + "Move to this computer"
 *                   (em cooldown: data + "Contact support")
 *   ID diferente    "Fix activation" → login → refresh no servidor → regrava e destrava
 *   offline         "Save activation request" (.paereq, docs/PAEREQ.md) →
 *                   proaudioelements.com → My account → Offline activation → "Import license file"
 *                   (o cliente nunca vê machine ID)
 *
 * Contrato (pae-licensing/CLAUDE.md): identidade = conta do WordPress; o servidor é o dono das
 * regras; key file JUCE no caminho fixo (Engine.createLicenseUnlocker grava/lê); rede SÓ por
 * clique do usuário (Server.callWithPOST/GET, assíncrono); senha e token nunca gravados (token só
 * em memória, logout no fim); account.json só com o e-mail.
 *
 * Fluxo online: POST <site>/wp-json/pae/v1/auth/plugin-login → license_jwt
 *               POST <server>/v1/auth/exchange → device_token (memória)
 *               GET  <server>/v1/licenses → activate | move | refresh → key file → logout
 *
 * Chamadas sempre em sequência: cada passo dispara o seguinte no callback e o Server do HISE tem
 * uma única thread de rede (GlobalServer::WebThread), então nunca há duas ao mesmo tempo.
 *
 * Só no plugin EXPORTADO: Server.callWithPOST com corpo em texto (JSON) é recusado pelo editor do
 * HISE (parâmetro tipado como objeto só no backend — ScriptMacroDefinitions.h, ADD_TYPED_API_METHOD).
 * No editor o botão Activate mostra um aviso; "Import license file" funciona nos dois.
 *
 * Key file antigo (HISE Activate) no mesmo caminho: cai na tela de login normal e, antes de ser
 * sobrescrito, é copiado para "<arquivo>.old" (uma vez).
 *
 * HiseScript: `local` só em inline function; em function() use var. Inline function só pode
 * ser chamada depois de declarada. Callback anônimo só enxerga variável de fora com captura
 * function[x](...). Registradores (reg) são globais: nomes aqui evitam colidir com a interface.
 * Instalação: README.md ao lado. include("PaeLicense.js") no FIM do onInit.
 */

namespace PaeLicense
{
	// ---------------------------------------------------------------
	// CONSTANTES — ajustar por produto
	// ---------------------------------------------------------------
	const var PRODUCT_KEY       = "lithium808";           // products.key no servidor (login e .paereq)
	const var PRODUCT_NAME      = "Lithium 808";           // nome mostrado (título do overlay)
	const var PUBLIC_KEY_PREFIX = "acd1a8a18ee8";      // 12 primeiros caracteres do MÓDULO (parte após a vírgula) da PublicKey do RSA.xml
	const var UI_WIDTH          = 400;                 // tamanho da interface do plugin
	const var UI_HEIGHT         = 722;
	const var UI_SCALE          = 1.0;                 // tamanho do overlay: 1.0 = medidas do JUCE (título 22, textos 13–15,
	                                                   // campos e botões de 38–40 px). Aumente/diminua se a escrita ficar pequena/grande.

	// Produção (iguais em todos os produtos)
	const var SITE_URL   = "https://proaudioelements.com";
	const var SERVER_URL = "https://pae-licensing-9yjtr.ondigitalocean.app";

	// true = tenta o login também dentro do editor do HISE (o editor recusa o corpo JSON em texto;
	// deixe false, a não ser para testar um HISE compilado sem essa checagem)
	const var EDITOR_LOGIN = false;

	const var LOCKED_POLL_MS = 5000;      // relê o key file enquanto travado
	const var TAMPER_MIN_MS  = 120000;    // anti-tamper: 2–6 min aleatórios
	const var TAMPER_MAX_MS  = 360000;
	const var DONE_MS        = 1400;      // "Activated. Enjoy!" antes de sumir

	// Visual Studio Black (igual ao módulo JUCE)
	const var COL_BG      = 0xFB000000;   // preto, ~98%
	const var COL_RED     = 0xFFD80000;
	const var COL_FIELD   = 0xFF0E0E0E;
	const var COL_LINE    = 0xFF2C2C2C;
	const var COL_TEXT    = 0xFFFFFFFF;
	const var COL_SUB     = 0xFFC8C8C8;
	const var COL_GREY    = 0xFF9A9A9A;
	const var COL_WHITE35 = 0x59FFFFFF;
	const var COL_WHITE70 = 0xB3FFFFFF;
	const var FONT        = "Mona Sans";
	const var FONT_BOLD   = "Mona Sans Bold";   // título e botões (no JUCE: Font::bold)
	// Todas as medidas abaixo são as do LicenseOverlay do JUCE multiplicadas por SC. O JUCE calcula a
	// escala pelo tamanho da janela (0.8 numa interface de 400 px), o que deixa a escrita pequena demais
	// em interface estreita; aqui ela é a constante UI_SCALE do produto.
	const var SC          = UI_SCALE;

	// Fator só das FONTES (não mexe em medidas de layout). Vem do FONT_SCALE do
	// projeto (Scripts/FontConfig.js), que compensa o texto maior no macOS.
	// Se o projeto não define FONT_SCALE, vale 1.0 (tamanhos sem alteração).
	const var FS          = isDefined(FONT_SCALE) ? FONT_SCALE : 1.0;
	const var COL_W       = Math.min(Math.round(380 * SC), UI_WIDTH - Math.round(40 * SC));   // coluna central
	const var FIELD_H     = Math.round(38 * SC);
	const var EYE_W       = FIELD_H;      // área do olho no campo de senha (quadrada, como no JUCE)
	const var MONTHS      = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

	// Estados do key file
	const var UNLOCKED         = 0;
	const var NOT_ACTIVATED    = 1;
	const var MACHINE_MISMATCH = 2;
	const var KEY_INVALID      = 3;

	// ---------------------------------------------------------------
	// Objetos
	// ---------------------------------------------------------------
	const var ul = Engine.createLicenseUnlocker();
	const var projectName = Engine.getProjectInfo().ProjectName; // "Keyfile for <ProjectName> <versão>"
	reg paeState = -1;
	reg paeTampered = 0;
	// Machine ID principal desta máquina (SMBIOS no plugin exportado com JUCE_USE_BETTER_MACHINE_IDS)
	const var machineId = FileSystem.getSystemId();
	// {PROJECT_FOLDER} aqui é a pasta Images do projeto → Images/fonts/MonaSans.ttf e MonaSans-Bold.ttf
	Engine.loadFontAs("{PROJECT_FOLDER}fonts/MonaSans.ttf", FONT);
	Engine.loadFontAs("{PROJECT_FOLDER}fonts/MonaSans-Bold.ttf", FONT_BOLD);

	const var lockTimer   = Engine.createTimerObject();
	const var tamperTimer = Engine.createTimerObject();
	const var doneTimer   = Engine.createTimerObject();

	// Ganchos opcionais
	reg paeOnTamper = function() {};
	reg paeOnStateChanged = function(newState) {};
	inline function setTamperCallback(f) { paeOnTamper = f; }
	inline function setStateCallback(f) { paeOnStateChanged = f; }

	// Sessão (só em memória; nunca gravada)
	reg paeToken = "";
	reg paeBusy = 0;
	reg paeEmailTyping = 0;   // 1 = digitando no campo de e-mail (esconde o texto "Email")
	reg paeEmailSeen = "";     // último texto do campo de e-mail visto pelo callback
	reg paeFixMode = 0;
	reg paeCandidates = [];     // licenças deste produto na conta
	reg paeCandidateIdx = 0;
	reg paeFullSerial = "";
	reg paeFullComputers = [];  // [{machine_id, device_name, os, created_at}]
	reg paeFullNext = "";       // next_transfer_at (ISO) quando em cooldown
	reg paePassword = "";       // texto do campo de senha (só enquanto digita)
	reg paeStatusText = "";
	reg paeStatusIsError = 0;
	reg paeSupport = 0;         // mostra "Contact support"

	// ---------------------------------------------------------------
	// Utilidades
	// ---------------------------------------------------------------
	inline function osKey()
	{
		return Engine.getOS() == "OSX" ? "mac" : "win";
	}

	inline function deviceName()
	{
		local st = Engine.getSystemStats();
		if (isDefined(st) && isDefined(st.ComputerName) && st.ComputerName != "")
			return "" + st.ComputerName;
		if (isDefined(st) && isDefined(st.DeviceName) && st.DeviceName != "")
			return "" + st.DeviceName;
		return "Computer";
	}

	/** Valor de "<prefixo> ..." numa linha do key file, ou "". */
	inline function keyfileLine(text, prefix)
	{
		local lines = text.replace("\r", "").split("\n");
		local li = 0;
		for (li = 0; li < lines.length; li++)
		{
			if (lines[li].indexOf(prefix) == 0)
				return lines[li].substring(prefix.length, lines[li].length);
		}
		return "";
	}

	/** Serial do key file atual ("User: ..."), ou "". */
	inline function currentSerial()
	{
		if (!ul.keyFileExists())
			return "";
		return keyfileLine(ul.getLicenseKeyFile().loadAsString(), "User: ").toUpperCase();
	}

	/** "2026-12-22T10:00:00.000Z" → "Dec 22, 2026" (mesmo formato do módulo JUCE) */
	inline function dateOnly(iso)
	{
		if (!isDefined(iso) || iso == null || ("" + iso) == "")
			return "";
		local s = "" + iso;
		if (s.length < 10)
			return s;
		local m = parseInt(s.substring(5, 7));
		if (m < 1 || m > 12)
			return s.substring(0, 10);
		return MONTHS[m - 1] + " " + s.substring(8, 10) + ", " + s.substring(0, 4);
	}

	/** next_transfer_at ainda no futuro = em cooldown (move bloqueado). */
	inline function isCooling(iso)
	{
		if (!isDefined(iso) || iso == null || ("" + iso) == "")
			return false;
		return Date.ISO8601ToMilliseconds("" + iso) > Date.getSystemTimeMs();
	}

	// ---------------------------------------------------------------
	// account.json — SÓ o e-mail (pasta fixa "Pro Audio Elements", compartilhada por todos os plugins)
	// ---------------------------------------------------------------
	inline function accountFile()
	{
		return FileSystem.getFolder(FileSystem.AppData).getParentDirectory().getChildFile("account.json");
	}

	inline function loadEmail()
	{
		local f = accountFile();
		if (!f.isFile())
			return "";
		local o = f.loadAsObject();
		if (!isDefined(o) || typeof o != "object" || !isDefined(o.format) || o.format != 1 || !isDefined(o.email))
			return "";
		local e = ("" + o.email).trim().toLowerCase();
		return Server.isEmailAddress(e) ? e : "";
	}

	/** Grava só o e-mail, só depois de login bem-sucedido. Temporário + move (atômico). */
	inline function saveEmail(email)
	{
		local e = ("" + email).trim().toLowerCase();
		if (e.length > 254 || !Server.isEmailAddress(e))
			return false;
		local f = accountFile();
		f.getParentDirectory().createDirectory();
		local tmp = f.getParentDirectory().getChildFile("account.json.tmp");
		if (!tmp.writeObject({ "format": 1, "email": e, "updated_at": Engine.getSystemTime(true) }))
			return false;
		if (f.isFile())
			f.deleteFileOrDirectory();
		return tmp.move(f);
	}

	// ---------------------------------------------------------------
	// Detecção do key file
	// ---------------------------------------------------------------
	inline function detect()
	{
		if (paeTampered == 1)
			return KEY_INVALID;
		if (ul.loadKeyFile() == 1)
			return UNLOCKED;
		if (!ul.keyFileExists())
			return NOT_ACTIVATED;
		local registered = ul.getRegisteredMachineId();
		if (registered != "" && registered.indexOf(machineId) == -1)
			return MACHINE_MISMATCH;
		return KEY_INVALID;
	}

	inline function stateName(s)
	{
		if (s == UNLOCKED) return "UNLOCKED";
		if (s == NOT_ACTIVATED) return "NOT_ACTIVATED";
		if (s == MACHINE_MISMATCH) return "MACHINE_MISMATCH";
		return "KEY_INVALID";
	}

	// ---------------------------------------------------------------
	// Componentes: overlay (desenha tudo), campo de e-mail (Label editável) e campo de senha
	// (Panel com teclado, desenha •••• — o HISE não tem campo de senha nativo)
	// ---------------------------------------------------------------
	const var Overlay = Content.addPanel("PaeLicenseOverlay", 0, 0);
	Overlay.set("width", UI_WIDTH);
	Overlay.set("height", UI_HEIGHT);
	// "All Callbacks": só esse nível entrega o MOVIMENTO do mouse (MouseCallbackComponent::mouseMove),
	// necessário para o highlight de botões e links ao passar o mouse, como no JUCE
	Overlay.set("allowCallbacks", "All Callbacks");
	Overlay.set("saveInPreset", false);
	Overlay.data.view = "signIn";   // signIn | fixIntro | full | offline | done
	Overlay.data.hover = "";
	Overlay.data.down = "";

	// Logo PRO AUDIO ELEMENTS: o mesmo wordmark do módulo JUCE (plugin/juce/pae_license/ui/pae_Wordmark.h,
	// SVG 2940x484), em vetor — nítido em qualquer zoom. Os "d" do SVG convertidos para o formato de texto
	// do juce::Path (Path.fromString): um caminho com as letras vermelhas, outro com as brancas.
	// LOGO_*_BOX = caixa de cada caminho dentro do desenho 2940x484 (g.fillPath estica o caminho na área dada).
	const var LOGO_DRAW_W = 130.0;   // largura do logo na tela, em px (× UI_SCALE)
	const var LOGO_W = 2940.0;
	const var LOGO_H = 484.0;
	const var LOGO_RED_BOX   = [0.77, 0.52, 1212.19, 255.5];
	const var LOGO_WHITE_BOX = [7.469, 2.81, 2931.581, 480.68];
	const var logoRed = Content.createPath();
	logoRed.fromString("m 305.72 0.52 l 0.77 0.52 l 0.77 255.93 l 57.55 255.93 l 57.55 185.65 c 57.55 185.57 57.55 185.409 57.63 185.329 c 58.609 178.739 64.299 173.62 71.21 173.62 l 305.71 173.62 c 353.38 173.62 392.34 134.659 392.34 87.07 c 392.34 39.48 353.38 0.52 305.71 0.52 l 305.72 0.52 z m 305.72 118.79 l 64.139 118.79 l 64.139 118.949 c 61.94 119.109 59.749 119.36 57.63 119.76 l 57.63 55.42 l 305.72 55.42 c 323.21 55.42 337.44 69.65 337.44 87.06 c 337.44 104.47 323.21 118.78 305.72 118.78 l 305.72 118.79 z m 802.949 87.07 c 802.949 39.489 763.909 0.52 716.319 0.52 l 411.379 0.52 l 411.379 255.93 l 468.239 255.93 l 468.239 185.729 c 469.049 178.979 474.829 173.609 481.819 173.609 l 716.409 173.609 c 733.819 173.689 748.049 187.929 748.049 205.329 l 748.049 255.92 l 802.949 255.92 l 802.949 204.109 c 802.619 181.819 793.679 161.489 779.439 146.199 c 779.769 145.869 802.949 130.419 802.949 87.07 z m 716.399 118.79 l 468.229 118.79 l 468.229 55.43 l 716.319 55.43 c 725.019 55.43 732.909 58.929 738.689 64.7 c 740.149 66.079 741.459 67.71 742.589 69.34 c 746.009 74.46 748.039 80.48 748.039 87.07 c 748.039 104.479 733.809 118.79 716.399 118.79 z m 1101.22 256.02 l 933.15 256.02 c 871.54 256.02 821.41 205.89 821.41 144.28 l 821.41 112.3 c 821.41 50.69 871.54 0.56 933.15 0.56 l 1101.22 0.56 c 1162.83 0.56 1212.96 50.69 1212.96 112.3 l 1212.96 144.28 c 1212.96 205.89 1162.83 256.02 1101.22 256.02 z m 933.15 55.41 c 901 55.41 874.84 81.57 874.84 113.719 l 874.84 142.75 c 874.84 174.9 901 201.06 933.15 201.06 l 1101.22 201.06 c 1133.37 201.06 1159.53 174.9 1159.53 142.75 l 1159.53 113.719 c 1159.53 81.57 1133.37 55.41 1101.22 55.41 l 933.15 55.41 z");
	const var logoWhite = Content.createPath();
	logoWhite.fromString("m 169.219 329.67 l 169.219 341.3 l 21.699 341.3 l 21.699 397.26 l 162.359 397.26 l 162.359 406.2 l 21.699 406.2 l 21.699 471.86 l 169.229 471.86 l 169.229 483.49 l 7.469 483.49 l 7.469 329.68 l 169.219 329.68 l 169.219 329.67 z m 405.189 329.67 l 405.189 471.85 l 552.719 471.85 l 552.719 483.48 l 390.969 483.48 l 390.969 329.67 l 405.189 329.67 z m 920.898 329.67 l 920.898 341.3 l 773.368 341.3 l 773.368 397.26 l 914.028 397.26 l 914.028 406.2 l 773.368 406.2 l 773.368 471.86 l 920.898 471.86 l 920.898 483.49 l 759.148 483.49 l 759.148 329.68 l 920.898 329.68 l 920.898 329.67 z m 1156.86 329.67 l 1248.7 466.83 l 1340.53 329.67 l 1354.75 329.67 l 1354.75 483.48 l 1340.53 483.48 l 1340.53 349.8 l 1251.26 483.48 l 1246.12 483.48 l 1156.85 349.8 l 1156.85 483.48 l 1142.63 483.48 l 1142.63 329.67 l 1156.85 329.67 l 1156.86 329.67 z m 1738.11 329.67 l 1738.11 341.3 l 1590.58 341.3 l 1590.58 397.26 l 1731.24 397.26 l 1731.24 406.2 l 1590.58 406.2 l 1590.58 471.86 l 1738.11 471.86 l 1738.11 483.49 l 1576.36 483.49 l 1576.36 329.68 l 1738.11 329.68 l 1738.11 329.67 z m 1969.9 329.67 l 2131.96 465.52 l 2131.96 329.67 l 2146.18 329.67 l 2146.18 483.48 l 2136.14 483.48 l 1974.08 347.63 l 1974.08 483.48 l 1959.86 483.48 l 1959.86 329.67 l 1969.9 329.67 z m 2542.35 329.67 l 2542.35 341.3 l 2456.3 341.3 l 2456.3 483.48 l 2442.08 483.48 l 2442.08 341.3 l 2356.03 341.3 l 2356.03 329.67 l 2542.36 329.67 l 2542.35 329.67 z m 2933.45 329.67 l 2933.45 341.3 l 2796.17 341.3 c 2779.36 341.3 2766.44 354.25 2766.44 371.03 c 2766.44 387.81 2779.37 400.76 2796.17 400.76 l 2897.63 400.76 c 2921.02 400.76 2938.99 418.76 2938.99 442.11 c 2938.99 465.46 2921.02 483.47 2897.63 483.47 l 2752.94 483.47 l 2752.94 471.84 l 2895.04 471.84 c 2911.85 471.84 2924.77 458.89 2924.77 442.11 c 2924.77 425.33 2911.84 412.38 2895.04 412.38 l 2793.58 412.38 c 2770.19 412.38 2752.22 394.38 2752.22 371.03 c 2752.22 347.68 2770.19 329.67 2793.58 329.67 l 2933.46 329.67 l 2933.45 329.67 z m 1496.75 2.819 l 1685.4 253.969 l 1630.19 253.969 l 1590.41 198.969 l 1384.06 198.969 l 1344.28 253.969 l 1289.07 253.969 l 1477.72 2.819 l 1496.77 2.819 l 1496.75 2.819 z m 1409.96 166.559 l 1564.5 166.559 l 1487.22 59.909 l 1409.95 166.559 l 1409.96 166.559 z m 1735.32 2.819 l 1735.32 128.389 c 1735.32 176.459 1772.33 213.529 1820.46 213.529 l 1898.34 213.529 c 1946.47 213.529 1983.48 176.459 1983.48 128.389 l 1983.48 2.819 l 2033.02 2.819 l 2033.02 128.389 c 2033.02 199.279 1978.44 253.959 1907.45 253.959 l 1811.36 253.959 c 1740.37 253.959 1685.79 199.279 1685.79 128.389 l 1685.79 2.819 l 1735.33 2.819 l 1735.32 2.819 z m 2301.97 2.819 c 2372.95 2.819 2427.54 57.499 2427.54 128.39 c 2427.54 199.28 2372.95 253.959 2301.97 253.959 l 2095.05 253.959 l 2095.05 2.81 l 2301.97 2.81 l 2301.97 2.819 z m 2144.59 213.53 l 2292.86 213.53 c 2340.99 213.53 2378 176.46 2378 128.39 c 2378 80.32 2340.99 43.249 2292.86 43.249 l 2144.59 43.249 l 2144.59 213.52 l 2144.59 213.53 z m 2527.71 2.819 l 2527.71 253.969 l 2478.17 253.969 l 2478.17 2.819 l 2527.71 2.819 z m 2813.47 2.819 c 2884.46 2.819 2939.05 57.499 2939.05 128.389 c 2939.05 199.279 2884.46 253.959 2813.47 253.959 l 2703.71 253.959 c 2632.73 253.959 2578.14 199.279 2578.14 128.389 c 2578.14 57.499 2632.73 2.819 2703.71 2.819 l 2813.47 2.819 z m 2627.68 128.389 c 2627.68 176.459 2664.69 213.529 2712.82 213.529 l 2804.37 213.529 c 2852.5 213.529 2889.51 176.459 2889.51 128.389 c 2889.51 80.319 2852.5 43.249 2804.37 43.249 l 2712.82 43.249 c 2664.69 43.249 2627.68 80.319 2627.68 128.389 z");

	// Olho do campo de senha (mesmo desenho do JUCE: duas curvas). Caixa do olho = y de 0 a 1; os pontos
	// de controle vão de -0.5 a 1.5, e é essa a caixa que o g.drawPath usa para posicionar.
	const var eyeShape = Content.createPath();
	eyeShape.startNewSubPath(0.0, 0.5);
	eyeShape.quadraticTo(0.5, -0.5, 1.0, 0.5);
	eyeShape.quadraticTo(0.5, 1.5, 0.0, 0.5);
	eyeShape.closeSubPath();

	const var Email = Content.addLabel("PaeLicenseEmail", 0, 0);
	Email.set("width", COL_W - Math.round(20 * SC));
	Email.set("height", FIELD_H - 8);
	Email.set("fontName", FONT);
	Email.set("fontSize", 15 * SC * FS);
	Email.set("alignment", "left");
	Email.set("editable", true);
	Email.set("multiline", false);
	Email.set("bgColour", 0x00000000);
	Email.set("itemColour", 0x00000000);
	Email.set("itemColour2", 0x00000000);
	Email.set("textColour", COL_TEXT);
	Email.set("saveInPreset", false);
	Email.set("text", "");

	const var Password = Content.addPanel("PaeLicensePassword", 0, 0);
	Password.set("width", COL_W);
	Password.set("height", FIELD_H);
	Password.set("allowCallbacks", "All Callbacks");   // movimento do mouse: highlight do olho
	Password.set("saveInPreset", false);
	Password.setMouseCursor("IBeamCursor", 0xFFFFFFFF, [0, 0]);   // cursor de texto, como num campo de verdade
	Password.data.focused = 0;
	Password.data.blink = 1;
	Password.data.show = 0;       // olho: 1 = mostra o que foi digitado (só na tela; nada é gravado)
	Password.data.eyeHover = 0;

	inline function fieldLeft() { return (UI_WIDTH - COL_W) / 2; }

	// ---------------------------------------------------------------
	// Layout: lista de itens [id, y, h] da vista atual, centrada verticalmente (rodapé = logo)
	// ---------------------------------------------------------------
	reg paeItems = [];   // [[id, y, h, label, kind]] kind: title|sub|field|primary|secondary|link|status|row|text

	inline function addItem(list, id, h, gap, label, kind)
	{
		list.push([id, 0, Math.round(h * SC), label, kind, Math.round(gap * SC)]);   // medidas do JUCE × escala
	}

	inline function layout()
	{
		local items = [];
		local v = Overlay.data.view;
		local hasEmail = ("" + Email.getValue()) != "";
		local hasStatus = paeStatusText != "";

		addItem(items, "title", 30, 4, PRODUCT_NAME, "title");
		if (v == "signIn")
		{
			addItem(items, "sub", 40, 14, paeFixMode == 1 ? "Sign in to confirm the activation on this computer." : "Sign in with your Pro Audio Elements account to activate.", "sub");
			addItem(items, "email", 38, hasEmail ? 2 : 8, "", "field");
			if (hasEmail) addItem(items, "other", 20, 6, "Use a different account", "link");
			addItem(items, "password", 38, 14, "", "field");
			if (hasStatus) addItem(items, "status", 34, 8, paeStatusText, "status");
			addItem(items, "primary", 40, 6, paeFixMode == 1 ? "Fix activation" : "Activate", "primary");
			if (paeSupport == 1) addItem(items, "support", 34, 6, "Contact support", "secondary");
			addItem(items, "forgot", 24, 18, "Forgot password?", "link");
			addItem(items, "offline", 22, 0, "No internet on this computer", "link");
			if (paeFixMode == 1) addItem(items, "back", 22, 0, "Back", "link");
		}
		else if (v == "fixIntro")
		{
			addItem(items, "sub", 40, 14, "The activation on this computer needs to be confirmed.", "sub");
			if (hasStatus) addItem(items, "status", 34, 8, paeStatusText, "status");
			addItem(items, "primary", 40, 6, "Fix activation", "primary");
			if (paeSupport == 1) addItem(items, "support", 34, 14, "Contact support", "secondary");
			addItem(items, "offline", 22, 0, "No internet on this computer", "link");
		}
		else if (v == "full")
		{
			addItem(items, "sub", 40, 14, "This license is active on the maximum number of computers.", "sub");
			local ci = 0;
			for (ci = 0; ci < paeFullComputers.length; ci++)
				addItem(items, "row" + ci, 40, 6, "", "row");
			if (isCooling(paeFullNext))
				addItem(items, "cooldown", 34, 6, "You can move this license again on " + dateOnly(paeFullNext) + ".", "text");
			if (paeSupport == 1) addItem(items, "support", 34, 8, "Contact support", "secondary");
			if (hasStatus) addItem(items, "status", 34, 8, paeStatusText, "status");
			addItem(items, "back", 22, 0, "Back", "link");
		}
		else if (v == "offline")
		{
			addItem(items, "sub", 40, 14, "Save the activation request and take it to any computer with internet.", "sub");
			addItem(items, "request", 40, 10, "Save activation request", "primary");
			addItem(items, "instr", 40, 12, "Then open proaudioelements.com → My account → Offline activation on any computer with internet.", "text");
			addItem(items, "import", 40, 8, "Import license file", "secondary");
			if (hasStatus) addItem(items, "status", 34, 8, paeStatusText, "status");
			addItem(items, "back", 22, 0, "Back", "link");
		}
		else // done
		{
			addItem(items, "sub", 40, 14, "Activated. Enjoy!", "sub");
		}

		local total = 0;
		local k = 0;
		for (k = 0; k < items.length; k++)
			total += items[k][2] + items[k][5];
		local y = Math.max(Math.round(12 * SC), (UI_HEIGHT - Math.round(60 * SC) - total) / 2);
		for (k = 0; k < items.length; k++)
		{
			items[k][1] = y;
			y += items[k][2] + items[k][5];
		}
		paeItems = items;

		// campos de texto acompanham o layout
		local showFields = v == "signIn";
		Email.set("visible", showFields && Overlay.get("visible"));
		Password.set("visible", showFields && Overlay.get("visible"));
		if (!(showFields && Overlay.get("visible")))
		{
			Password.data.focused = 0;
			Password.stopTimer();
		}
		for (k = 0; k < items.length; k++)
		{
			if (items[k][0] == "email")
			{
				Email.set("x", fieldLeft() + Math.round(10 * SC));
				Email.set("y", items[k][1] + 4);
			}
			if (items[k][0] == "password")
			{
				Password.set("x", fieldLeft());
				Password.set("y", items[k][1]);
			}
		}
		Overlay.repaint();
		Password.repaint();
	}

	/** Área do botão "Move to this computer" dentro da linha r (JUCE: min(190, metade), 4 de folga). */
	inline function moveRect(r)
	{
		local bw = Math.min(190 * SC, r[2] / 2);
		return [r[0] + r[2] - bw, r[1] + 4 * SC, bw, r[3] - 8 * SC];
	}

	inline function itemRect(it)
	{
		local w = COL_W;
		if (it[4] == "link")
			w = Math.min(COL_W, Math.round(260 * SC));
		return [(UI_WIDTH - w) / 2, it[1], w, it[2]];
	}

	// ---------------------------------------------------------------
	// Status / telas
	// ---------------------------------------------------------------
	inline function setInfo(text)
	{
		paeStatusText = text;
		paeStatusIsError = 0;
		layout();
	}

	inline function setError(text, contactSupport)
	{
		paeStatusText = text;
		paeStatusIsError = 1;
		paeSupport = contactSupport ? 1 : 0;
		layout();
	}

	inline function setBusy(b, message)
	{
		paeBusy = b ? 1 : 0;
		if (b)
		{
			paeStatusText = message;
			paeStatusIsError = 0;
		}
		layout();
	}

	/** Com e-mail lembrado o cliente só digita a senha; sem e-mail, começa pelo e-mail. */
	inline function focusLogin()
	{
		if (("" + Email.getValue()) != "")
			Password.grabFocus();
		else
			Email.grabFocus();
	}

	inline function show(view)
	{
		Overlay.data.view = view;
		paeStatusText = "";
		paeStatusIsError = 0;
		paeSupport = 0;
		if (view != "full")
		{
			paeFullComputers = [];
			paeFullNext = "";
		}
		layout();
		if (view == "signIn")
			focusLogin();
	}

	inline function homeView()
	{
		// Só "outro machine ID" abre o Fix activation. Arquivo inválido (ex.: key file antigo do
		// HISE Activate, assinado com outra chave) é login normal, como no módulo JUCE.
		return paeState == MACHINE_MISMATCH ? "fixIntro" : "signIn";
	}

	// ---------------------------------------------------------------
	// Estado do key file → overlay
	// ---------------------------------------------------------------
	inline function setState(s)
	{
		if (s == paeState)
			return;
		paeState = s;

		if (s == UNLOCKED)
		{
			Overlay.set("visible", false);
			Email.set("visible", false);
			Password.set("visible", false);
			lockTimer.stopTimer();
		}
		else
		{
			Overlay.set("visible", true);
			paeFixMode = 0;
			show(homeView());
			if (!lockTimer.isTimerRunning())
				lockTimer.startTimer(LOCKED_POLL_MS);
		}

		Console.print("PaeLicense: " + stateName(s));
		paeOnStateChanged(s);
	}

	/** Relê o key file e atualiza o overlay. */
	inline function refresh()
	{
		setState(detect());
	}

	// Enquanto travado, relê a cada 5 s (outra instância ou a página do site podem ter gravado)
	lockTimer.setTimerCallback(function()
	{
		if (PaeLicense.paeBusy == 1 || PaeLicense.Overlay.data.view == "done")
			return;
		PaeLicense.refresh();
	});

	doneTimer.setTimerCallback(function()
	{
		PaeLicense.doneTimer.stopTimer();
		PaeLicense.refresh();
	});

	// ---------------------------------------------------------------
	// Key file: instalar (confere produto e máquina antes; o unlocker confere a assinatura)
	// ---------------------------------------------------------------
	/** "" se o arquivo serve para este produto e esta máquina; senão a mensagem para o cliente. */
	inline function checkImport(text)
	{
		if (text.indexOf("Keyfile for ") != 0)
			return "This is not a valid license file.";
		local app = keyfileLine(text, "Keyfile for ");
		if (app.indexOf(projectName + " ") != 0 && app != projectName)
			return "This license file is for a different product.";
		local machines = keyfileLine(text, "Machine numbers: ");
		if (machines.indexOf(machineId) == -1)
			return "This license file is for a different computer.";
		return "";
	}

	/** Grava com writeKeyFile (o arquivo que o plugin lê, nome da plataforma) e desfaz se a assinatura não valer. */
	inline function installKeyfile(text)
	{
		local problem = checkImport(text);
		if (problem != "")
			return problem;
		local f = ul.getLicenseKeyFile();
		local had = f.isFile();
		local previous = had ? f.loadAsString() : "";
		if (had && previous != text)
		{
			// guarda o arquivo que estava lá (ex.: licença antiga do HISE Activate) antes de sobrescrever;
			// só na primeira vez, para a cópia continuar sendo a do arquivo original
			local old = f.getParentDirectory().getChildFile(f.toString(3) + ".old");   // 3 = nome com extensão
			if (!old.isFile())
				old.writeString(previous);
		}
		if (ul.writeKeyFile(text) == 1)
			return "";
		if (had)
			f.writeString(previous);
		else
			f.deleteFileOrDirectory();
		ul.loadKeyFile();
		return "This is not a valid license file.";
	}

	inline function activated()
	{
		paeFixMode = 0;
		setBusy(false, "");
		show("done");
		doneTimer.startTimer(DONE_MS);
	}

	// ---------------------------------------------------------------
	// Rede (só por clique): Server.* é assíncrono; cada passo chama o seguinte no callback
	// ---------------------------------------------------------------
	const var NO_CONNECTION = "Could not connect. Check your internet connection and try again.";
	const var GENERIC = "Something went wrong. Please try again.";

	inline function resp(response, key)
	{
		if (!isDefined(response) || typeof response != "object" || !isDefined(response[key]))
			return "";
		return response[key];
	}

	inline function headers(withToken)
	{
		local h = "Content-Type: application/json\r\nAccept: application/json";
		if (withToken && paeToken != "")
			h += "\r\nAuthorization: Bearer " + paeToken;
		Server.setHttpHeader(h);
	}

	inline function logout()
	{
		if (paeToken == "")
			return;
		Server.setBaseURL(SERVER_URL);
		headers(true);
		Server.callWithPOST("/v1/auth/logout", "{}", function(status, response) {});
		paeToken = "";
	}

	inline function finishWithError(message, contactSupport)
	{
		logout();
		setBusy(false, "");
		if (Overlay.data.view == "full" || Overlay.data.view == "done")
			show("signIn");
		setError(message, contactSupport);
	}

	inline function installFromResponse(response)
	{
		local text = "" + resp(response, "keyfile");
		local problem = installKeyfile(text);
		logout();
		if (problem != "")
		{
			setBusy(false, "");
			setError(problem, false);
			return;
		}
		activated();
	}

	/** Lista de computadores da licença cheia (sem expor machine ID na tela; o ID vai só no move). */
	inline function showFull(serial, activations, nextAt)
	{
		paeFullSerial = serial;
		paeFullComputers = [];
		if (isDefined(activations))
		{
			for (a in activations)
				paeFullComputers.push({ "machine_id": "" + resp(a, "machine_id"), "device_name": "" + resp(a, "device_name"), "os": "" + resp(a, "os"), "created_at": "" + resp(a, "created_at") });
		}
		paeFullNext = isDefined(nextAt) && nextAt != null ? "" + nextAt : "";
		setBusy(false, "");
		show("full");
		paeSupport = isCooling(paeFullNext) ? 1 : 0;
		layout();
	}

	/**
	 * Ordem do módulo JUCE depois do Fix: (2) esta máquina já ativa em alguma licença → activate só
	 * reemite; (3) primeira licença com vaga livre; (4) todas cheias → lista da primeira.
	 */
	const var pickNormal = function()
	{
		var cands = PaeLicense.paeCandidates;
		var pi = 0;
		for (pi = 0; pi < cands.length; pi++)
		{
			for (a in cands[pi].activations)
			{
				var ids = PaeLicense.resp(a, "machine_ids");
				if ((ids != "" && ids.contains(PaeLicense.machineId)) || PaeLicense.resp(a, "machine_id") == PaeLicense.machineId)
					return PaeLicense.tryActivate(pi);
			}
		}
		for (pi = 0; pi < cands.length; pi++)
			if (cands[pi].activations.length < cands[pi].limit)
				return PaeLicense.tryActivate(pi);
		PaeLicense.showFull(cands[0].serial, cands[0].activations, cands[0].next_transfer_at);
	};

	// Callbacks das chamadas (function: resolvem PaeLicense.* em tempo de execução). Declarados ANTES
	// das inline functions que os passam ao Server — const var precisa existir antes do uso.
	// --- passo 1: login no site → license_jwt
	const var onLogin = function(status, response)
	{
		if (status < 100)
			return PaeLicense.finishWithError(PaeLicense.NO_CONNECTION, false);
		if (status == 401)
			return PaeLicense.finishWithError("Email or password is incorrect.", false);
		if (status == 429)
			return PaeLicense.finishWithError("Too many attempts. Please wait a few minutes and try again.", false);
		var jwt = "" + PaeLicense.resp(response, "license_jwt");
		if (status != 200 || jwt == "")
			return PaeLicense.finishWithError(PaeLicense.GENERIC, false);

		PaeLicense.saveEmail(("" + PaeLicense.Email.getValue()));   // só o e-mail, só depois do login ok

		Server.setBaseURL(PaeLicense.SERVER_URL);
		PaeLicense.headers(false);
		Server.callWithPOST("/v1/auth/exchange",
			JSON.stringify({ "jwt": jwt, "device_name": PaeLicense.PRODUCT_NAME + " on " + PaeLicense.deviceName(), "platform": PaeLicense.osKey(), "app_version": Engine.getProjectInfo().ProjectVersion }),
			PaeLicense.onExchange);
	};

	// --- passo 2: license_jwt → device_token (sem machine_key: não derruba a sessão do app na mesma máquina)
	const var onExchange = function(status, response)
	{
		if (status < 100)
			return PaeLicense.finishWithError(PaeLicense.NO_CONNECTION, false);
		var token = "" + PaeLicense.resp(response, "device_token");
		if (status != 200 || token == "")
			return PaeLicense.finishWithError(PaeLicense.GENERIC, false);
		PaeLicense.paeToken = token;
		Server.setBaseURL(PaeLicense.SERVER_URL);
		PaeLicense.headers(true);
		Server.callWithGET("/v1/licenses", {}, PaeLicense.onLicenses);
	};

	// --- passo 3: licenças da conta
	const var onLicenses = function(status, response)
	{
		if (status < 100)
			return PaeLicense.finishWithError(PaeLicense.NO_CONNECTION, false);
		if (status != 200)
			return PaeLicense.finishWithError(PaeLicense.GENERIC, false);

		var list = PaeLicense.resp(response, "licenses");
		var cands = [];
		if (isDefined(list) && list != "")
		{
			for (l in list)
			{
				if (PaeLicense.resp(l, "status") != "active") continue;
				var prod = PaeLicense.resp(l, "product");
				if (PaeLicense.resp(prod, "key") != PaeLicense.PRODUCT_KEY) continue;
				var acts = PaeLicense.resp(l, "activations");
				var tr = PaeLicense.resp(l, "transfer");
				cands.push({
					"serial": "" + PaeLicense.resp(l, "serial"),
					"limit": Math.max(1, parseInt(PaeLicense.resp(l, "limit"))),
					"activations": acts == "" ? [] : acts,
					"next_transfer_at": PaeLicense.resp(tr, "next_transfer_at")
				});
			}
		}
		PaeLicense.paeCandidates = cands;
		if (cands.length == 0)
		{
			PaeLicense.logout();
			PaeLicense.setBusy(false, "");
			PaeLicense.show("signIn");
			PaeLicense.setError("No active license for " + PaeLicense.PRODUCT_NAME + " was found in this account.", false);
			return;
		}

		// (1) Fix activation: refresh na licença do key file; (2)-(4) em pickNormal
		if (PaeLicense.paeFixMode == 1)
			return PaeLicense.tryRefresh(0);
		PaeLicense.pickNormal();
	};

	const var onRefresh = function(status, response)
	{
		if (status < 100)
			return PaeLicense.finishWithError(PaeLicense.NO_CONNECTION, false);
		if (status == 200)
			return PaeLicense.installFromResponse(response);
		var code = PaeLicense.resp(response, "code");
		if (code == "refresh_limit")
			return PaeLicense.finishWithError("This activation can't be fixed automatically. Please contact support.", true);
		// other_machine / not_found / anchor_too_recent: não é este computador nessa licença →
		// próxima licença candidata ao refresh; acabando, fluxo normal (vaga livre ou move)
		PaeLicense.tryRefresh(PaeLicense.paeCandidateIdx + 1);
	};

	const var onActivate = function(status, response)
	{
		if (status < 100)
			return PaeLicense.finishWithError(PaeLicense.NO_CONNECTION, false);
		if (status == 200)
			return PaeLicense.installFromResponse(response);
		var code = PaeLicense.resp(response, "code");
		if (code == "limit_reached")
			return PaeLicense.tryActivate(PaeLicense.paeCandidateIdx + 1);
		if (code == "license_revoked")
			return PaeLicense.finishWithError("This license is no longer active. Please contact support.", true);
		if (code == "anchor_too_recent")
			return PaeLicense.finishWithError("This activation can't be completed right now. Please try again later or contact support.", true);
		PaeLicense.finishWithError(PaeLicense.GENERIC, false);
	};

	// --- Move to this computer (licença cheia; o token continua em memória até sair da tela)
	const var onMove = function(status, response)
	{
		if (status < 100)
			return PaeLicense.finishWithError(PaeLicense.NO_CONNECTION, false);
		if (status == 200)
			return PaeLicense.installFromResponse(response);
		var code = PaeLicense.resp(response, "code");
		if (code == "transfer_cooldown")
		{
			var cands = PaeLicense.paeCandidates;
			var acts = cands.length > 0 ? cands[0].activations : [];
			return PaeLicense.showFull(PaeLicense.paeFullSerial, acts, PaeLicense.resp(response, "next_transfer_at"));
		}
		if (status == 401)
		{
			PaeLicense.paeToken = "";
			PaeLicense.setBusy(false, "");
			PaeLicense.show("signIn");
			PaeLicense.setError("Please sign in again.", false);
			return;
		}
		PaeLicense.finishWithError(PaeLicense.GENERIC, false);
	};

	// --- passo 4: activate numa licença candidata (vaga livre / mesma máquina)
	inline function tryActivate(idx)
	{
		if (idx >= paeCandidates.length)
		{
			// todas cheias → lista da primeira
			local c = paeCandidates[0];
			showFull(c.serial, c.activations, c.next_transfer_at);
			return;
		}
		paeCandidateIdx = idx;
		local c = paeCandidates[idx];
		Server.setBaseURL(SERVER_URL);
		headers(true);
		Server.callWithPOST("/v1/licenses/" + c.serial + "/activate",
			JSON.stringify({ "machine_id": machineId, "alt_machine_ids": [], "os": osKey(), "device_name": deviceName(), "app_version": Engine.getProjectInfo().ProjectVersion }),
			onActivate);
	}

	// --- passo 3b: Fix activation → refresh na licença do key file
	inline function tryRefresh(idx)
	{
		local keySerial = currentSerial();
		local i2 = idx;
		while (i2 < paeCandidates.length && keySerial != "" && paeCandidates[i2].serial != keySerial)
			i2++;
		if (i2 >= paeCandidates.length)
		{
			pickNormal();   // nenhuma bate: fluxo normal (já ativa aqui / vaga livre / cheia)
			return;
		}
		paeCandidateIdx = i2;
		Server.setBaseURL(SERVER_URL);
		headers(true);
		Server.callWithPOST("/v1/licenses/" + paeCandidates[i2].serial + "/refresh",
			JSON.stringify({ "machine_ids": [machineId], "os": osKey() }), onRefresh);
	}

	inline function submit()
	{
		if (paeBusy == 1)
			return;
		local e = ("" + Email.getValue()).trim();
		local p = paePassword;
		if (e == "" || p == "")
		{
			setError("Enter your email and password.", false);
			return;
		}
		if (paeTampered == 1)
		{
			setError(GENERIC, true);
			return;
		}
		if (Engine.isHISE() && !EDITOR_LOGIN)
		{
			// o editor do HISE recusa o corpo JSON em texto (ver cabeçalho); o plugin exportado não
			setError("Online activation runs in the exported plugin. In the HISE editor, use No internet on this computer > Import license file.", false);
			return;
		}
		paePassword = "";   // a senha só vive na chamada em andamento
		Password.data.show = 0;
		Password.repaint();
		logout();
		setBusy(true, paeFixMode == 1 ? "Confirming activation…" : "Activating…");
		Server.setEnforceTrailingSlash(false);
		Server.setBaseURL(SITE_URL);
		headers(false);
		Server.callWithPOST("/wp-json/pae/v1/auth/plugin-login",
			JSON.stringify({ "email": e, "password": p, "product_key": PRODUCT_KEY, "device_name": deviceName(), "os": osKey() }),
			onLogin);
	}

	inline function moveHere(fromMachineId)
	{
		if (paeBusy == 1)
			return;
		if (paeToken == "" || paeFullSerial == "")
		{
			show("signIn");
			setError("Please sign in again.", false);
			return;
		}
		setBusy(true, "Moving the license to this computer…");
		Server.setBaseURL(SERVER_URL);
		headers(true);
		Server.callWithPOST("/v1/licenses/" + paeFullSerial + "/move",
			JSON.stringify({ "from_machine_id": fromMachineId, "machine_id": machineId, "alt_machine_ids": [], "os": osKey(), "device_name": deviceName(), "app_version": Engine.getProjectInfo().ProjectVersion }),
			onMove);
	}

	// ---------------------------------------------------------------
	// Offline: .paereq (docs/PAEREQ.md) e import
	// ---------------------------------------------------------------
	/** checksum = 8 primeiros hex de SHA-256(material), maiúsculas. HiseScript só tem SHA-256 de ARQUIVO. */
	inline function paereqChecksum(material)
	{
		local tmp = FileSystem.getFolder(FileSystem.Temp).getChildFile("paereq-checksum.txt");
		tmp.writeString(material);
		local h = tmp.getHash().substring(0, 8).toUpperCase();
		tmp.deleteFileOrDirectory();
		return h;
	}

	inline function buildRequest()
	{
		local serial = currentSerial();
		// "1" como texto: número em HiseScript pode virar "1.0" na concatenação
		local material = "1|" + PRODUCT_KEY + "|" + serial + "|" + machineId + "||" + osKey();
		return {
			"format": 1,
			"product_key": PRODUCT_KEY,
			"product_name": PRODUCT_NAME,
			"serial": serial,
			"machine_id": machineId,
			"alt_machine_ids": [],
			"os": osKey(),
			"device_name": deviceName(),
			"app_version": Engine.getProjectInfo().ProjectVersion,
			"created_at": Engine.getSystemTime(true),
			"checksum": paereqChecksum(material)
		};
	}

	inline function saveRequest()
	{
		local name = PRODUCT_KEY + "-" + machineId + ".paereq";
		local start = FileSystem.getFolder(FileSystem.Documents).getChildFile(name);
		FileSystem.browse(start, true, "*.paereq", function(f)
		{
			if (!isDefined(f))
				return;
			if (f.writeObject(PaeLicense.buildRequest()))
				PaeLicense.setInfo("Activation request saved. Take it to a computer with internet.");
			else
				PaeLicense.setError("Could not save the file there. Choose another folder.", false);
		});
	}

	inline function importLicense()
	{
		local start = FileSystem.getFolder(FileSystem.Documents);
		// Qualquer nome (o navegador pode ter renomeado): vale o CONTEÚDO; writeKeyFile grava com o nome da plataforma
		FileSystem.browse(start, false, "*", function(f)
		{
			if (!isDefined(f))
				return;
			var text = f.loadAsString();
			var problem = PaeLicense.checkImport(text);
			if (problem != "")
			{
				PaeLicense.setError(problem, false);
				return;
			}
			if (PaeLicense.ul.keyFileExists() && PaeLicense.ul.loadKeyFile() == 1)
			{
				Engine.showYesNoWindow("Replace license file?", "A valid license file is already installed on this computer. Replace it?", function[text](ok)
				{
					if (!ok) return;
					var p2 = PaeLicense.installKeyfile(text);
					if (p2 != "") PaeLicense.setError(p2, false); else PaeLicense.activated();
				});
				return;
			}
			var p1 = PaeLicense.installKeyfile(text);
			if (p1 != "") PaeLicense.setError(p1, false); else PaeLicense.activated();
		});
	}

	// ---------------------------------------------------------------
	// Desenho
	// ---------------------------------------------------------------
	Overlay.setPaintRoutine(function(g)
	{
		g.fillAll(COL_BG);
		var items = PaeLicense.paeItems;
		var ii;
		for (ii = 0; ii < items.length; ii++)
		{
			var it = items[ii];
			var r = PaeLicense.itemRect(it);
			var kind = it[4];
			var hot = this.data.hover == it[0];

			var down = this.data.down == it[0];

			if (kind == "title")
			{
				g.setColour(COL_TEXT);
				g.setFont(FONT_BOLD, 22.0 * SC * FS);
				g.drawAlignedText(it[3], r, "centred");
			}
			else if (kind == "sub" || kind == "text")
			{
				// centrado na caixa, até 2 linhas (como o Label do JUCE)
				g.setColour(COL_SUB);
				g.setFont(FONT, (kind == "sub" ? 14.0 : 13.0) * SC * FS);
				g.drawFittedText(it[3], r, "centred", 2, 1.0);
			}
			else if (kind == "field")
			{
				// campo reto, contorno de 1 px (TextEditor do JUCE)
				g.setColour(COL_FIELD);
				g.fillRect(r);
				g.setColour(COL_LINE);
				g.drawRect(r, 1.0);
				if (it[0] == "email" && PaeLicense.paeEmailTyping == 0 && ("" + PaeLicense.Email.getValue()) == "")
				{
					g.setColour(COL_GREY);
					g.setFont(FONT, 15.0 * SC * FS);
					g.drawAlignedText("Email", [r[0] + 10 * SC, r[1], r[2] - 20 * SC, r[3]], "left");
				}
			}
			else if (kind == "primary")
			{
				// vermelho; mais claro com o mouse em cima, mais escuro pressionado, apagado enquanto ocupado
				g.setColour(PaeLicense.paeBusy == 1 ? 0x59D80000 : (down ? 0xFFA20000 : (hot ? 0xFFDE2626 : COL_RED)));
				g.fillRoundedRectangle(r, 4.0 * SC);
				g.setColour(PaeLicense.paeBusy == 1 ? 0x66FFFFFF : COL_TEXT);
				g.setFont(FONT_BOLD, 14.5 * SC * FS);
				g.drawAlignedText(it[3], r, "centred");
			}
			else if (kind == "secondary")
			{
				g.setColour(PaeLicense.paeBusy == 1 ? 0x26FFFFFF : (hot ? COL_WHITE70 : COL_WHITE35));
				g.drawRoundedRectangle([r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1], 4.0 * SC, 1.0);
				g.setColour(PaeLicense.paeBusy == 1 ? 0x66FFFFFF : COL_TEXT);
				g.setFont(FONT_BOLD, 14.5 * SC * FS);
				g.drawAlignedText(it[3], r, "centred");
			}
			else if (kind == "link")
			{
				g.setColour(PaeLicense.paeBusy == 1 ? 0x669A9A9A : (hot ? COL_TEXT : COL_GREY));
				g.setFont(FONT, 13.0 * SC * FS);
				g.drawAlignedText(it[3], r, "centred");
			}
			else if (kind == "status")
			{
				g.setColour(PaeLicense.paeStatusIsError == 1 ? COL_RED : COL_TEXT);
				g.setFont(FONT, 13.5 * SC * FS);
				g.drawFittedText(it[3], r, "centred", 2, 1.0);
			}
			else if (kind == "row")
			{
				var idx = parseInt(it[0].substring(3, it[0].length));
				var c = PaeLicense.paeFullComputers[idx];
				var br = PaeLicense.moveRect(r);
				var tw = r[2] - br[2] - 8 * SC;
				var name = c.device_name != "" ? c.device_name : "Computer";
				var line = c.os == "mac" ? "macOS" : "Windows";
				if (c.created_at != "") line += "  ·  since " + PaeLicense.dateOnly(c.created_at);
				g.setColour(COL_TEXT);
				g.setFont(FONT, 13.0 * SC * FS);
				if (UI_WIDTH >= 560)
				{
					// uma linha, como no JUCE (encolhe até 70% se faltar espaço)
					g.drawFittedText(name + "  ·  " + line, [r[0], r[1], tw, r[3]], "left", 1, 0.7);
				}
				else
				{
					// interface estreita: nome em cima, sistema · desde embaixo
					g.drawFittedText(name, [r[0], r[1] + 2 * SC, tw, r[3] / 2], "left", 1, 0.7);
					g.setColour(COL_GREY);
					g.setFont(FONT, 11.5 * SC * FS);
					g.drawFittedText(line, [r[0], r[1] + r[3] / 2 - 2 * SC, tw, r[3] / 2], "left", 1, 0.7);
				}
				var canMove = PaeLicense.paeBusy == 0 && !PaeLicense.isCooling(PaeLicense.paeFullNext);
				g.setColour(canMove ? (hot ? COL_WHITE70 : COL_WHITE35) : 0x26FFFFFF);
				g.drawRoundedRectangle([br[0] + 0.5, br[1] + 0.5, br[2] - 1, br[3] - 1], 4.0 * SC, 1.0);
				g.setColour(canMove ? COL_TEXT : 0x66FFFFFF);
				g.setFont(FONT_BOLD, (UI_WIDTH >= 560 ? 14.5 : 12.5) * SC * FS);
				g.drawFittedText("Move to this computer", br, "centred", 1, 0.7);
			}
		}

		// Logo embaixo, centralizado, a 20 × escala do rodapé. Largura LOGO_DRAW_W × escala (o JUCE usa
		// 170, mas numa janela bem mais larga; em interface de plugin HISE fica grande demais)
		var lw = Math.min(LOGO_DRAW_W * SC, UI_WIDTH * 0.45);
		var lh = lw * LOGO_H / LOGO_W;
		var lx = (UI_WIDTH - lw) / 2;
		var ly = UI_HEIGHT - lh - 20.0 * SC;
		var k = lw / LOGO_W;
		g.setColour(COL_RED);
		g.fillPath(PaeLicense.logoRed, [lx + LOGO_RED_BOX[0] * k, ly + LOGO_RED_BOX[1] * k, LOGO_RED_BOX[2] * k, LOGO_RED_BOX[3] * k]);
		g.setColour(COL_TEXT);
		g.fillPath(PaeLicense.logoWhite, [lx + LOGO_WHITE_BOX[0] * k, ly + LOGO_WHITE_BOX[1] * k, LOGO_WHITE_BOX[2] * k, LOGO_WHITE_BOX[3] * k]);
	});

	// Campo de senha: •••• (ou o texto, com o olho ligado). Como o TextEditor do JUCE: campo reto,
	// contorno de 1 px, 2 px vermelho com foco; "Password" só aparece sem foco e vazio.
	Password.setPaintRoutine(function(g)
	{
		var r = [0, 0, this.getWidth(), this.getHeight()];
		var pad = 10 * SC;
		g.setColour(COL_FIELD);
		g.fillRect(r);
		g.setColour(this.data.focused == 1 ? COL_RED : COL_LINE);
		g.drawRect(r, this.data.focused == 1 ? 2.0 : 1.0);
		g.setFont(FONT, 15.0 * SC * FS);
		var n = PaeLicense.paePassword.length;
		var textW = r[2] - 2 * pad - EYE_W;   // o texto não passa por baixo do olho
		var dots = "";
		if (n == 0)
		{
			if (this.data.focused == 0)
			{
				g.setColour(COL_GREY);
				g.drawAlignedText("Password", [pad, 0, textW, r[3]], "left");
			}
		}
		else
		{
			if (this.data.show == 1)
				dots = PaeLicense.paePassword;
			else
			{
				var di;
				for (di = 0; di < n; di++) dots += "•";
			}
			// senha mais larga que o campo: mostra o fim (onde o cliente está digitando)
			while (dots.length > 1 && g.getStringWidth(dots) > textW)
				dots = dots.substring(1, dots.length);
			g.setColour(COL_TEXT);
			g.drawAlignedText(dots, [pad, 0, textW, r[3]], "left");
		}
		// caret piscando enquanto o campo tem foco
		if (this.data.focused == 1 && this.data.blink == 1)
		{
			var cx = pad + (n == 0 ? 0 : g.getStringWidth(dots)) + 1;
			g.setColour(COL_TEXT);
			g.fillRect([cx, r[3] * 0.24, 1, r[3] * 0.52]);
		}

		// Olho (medidas do EyeButton do JUCE): caixa w × 0.6w centrada na área quadrada à direita;
		// cinza, branco com o mouse em cima ou com a senha visível; riscado quando visível.
		var ew = Math.min(EYE_W * 0.6, r[3] * 0.9);
		var eh = ew * 0.6;
		var ex = r[2] - EYE_W + (EYE_W - ew) / 2;
		var ey = (r[3] - eh) / 2;
		var stroke = Math.max(1.2, ew * 0.075);
		g.setColour((this.data.show == 1 || this.data.eyeHover == 1) ? COL_TEXT : COL_GREY);
		g.drawPath(PaeLicense.eyeShape, [ex, ey - eh * 0.5, ew, eh * 2.0], stroke);
		var pupil = eh * 0.6;
		g.fillEllipse([ex + (ew - pupil) / 2, ey + (eh - pupil) / 2, pupil, pupil]);
		if (this.data.show == 1)
		{
			// risco com uma folga da cor do campo, para separar do desenho — drawLine(x1, x2, y1, y2, espessura)
			var colNow = (this.data.show == 1 || this.data.eyeHover == 1) ? COL_TEXT : COL_GREY;
			g.setColour(COL_FIELD);
			g.drawLine(ex + ew * 0.08, ex + ew - ew * 0.08, ey + eh + ew * 0.12, ey - ew * 0.12, stroke * 2.6);
			g.setColour(colNow);
			g.drawLine(ex + ew * 0.08, ex + ew - ew * 0.08, ey + eh + ew * 0.12, ey - ew * 0.12, stroke);
		}
	});

	Password.setTimerCallback(function()
	{
		this.data.blink = this.data.blink == 1 ? 0 : 1;
		this.repaint();
	});

	Password.setConsumedKeyPresses("all");
	Password.setKeyPressCallback(function(obj)
	{
		if (obj.isFocusChange)
		{
			this.data.focused = obj.hasFocus ? 1 : 0;
			this.data.blink = 1;
			if (obj.hasFocus) this.startTimer(500); else this.stopTimer();
			this.repaint();
			return;
		}
		if (PaeLicense.paeBusy == 1)
			return;
		if (obj.keyCode == 13)         // Enter = Activate / Fix
		{
			PaeLicense.submit();
			return;
		}
		// Apagar. Os códigos mudam por sistema (JUCE, KeyPress::backspaceKey / deleteKey):
		//   Backspace: 8 no Windows, 127 no macOS
		//   Delete:    65582 no Windows (VK_DELETE | 0x10000), 63272 no macOS (NSDeleteFunctionKey)
		// O campo não tem cursor, então Delete também apaga o último caractere.
		if (obj.keyCode == 8 || obj.keyCode == 127 || obj.keyCode == 65582 || obj.keyCode == 63272)
		{
			var p = PaeLicense.paePassword;
			if (p.length > 0)
				PaeLicense.paePassword = p.substring(0, p.length - 1);
			this.repaint();
			return;
		}
		if (obj.keyCode == 9 || obj.keyCode == 27)   // Tab / Esc: nada
			return;
		// Setas, Home, End, F1...: no macOS são 63232 a 63743 e no Windows vêm com 0x10000.
		// Não são texto e não podem entrar na senha.
		if (obj.keyCode >= 63232)
			return;
		// obj.cmd = Ctrl ou Cmd (ScriptingApiContent.h, createKeyboardCallbackObject); com Alt junto é AltGr
		if (obj.cmd && !obj.alt && (obj.keyCode == 86 || obj.keyCode == 118))   // Ctrl/Cmd+V: colar (gerenciador de senhas)
		{
			var clip = ("" + Engine.getClipboardContent()).replace("\r", "").replace("\n", "");
			PaeLicense.paePassword = (PaeLicense.paePassword + clip).substring(0, 256);
			this.repaint();
			return;
		}
		if (obj.character != "" && (!obj.cmd || obj.alt) && PaeLicense.paePassword.length < 256)   // AltGr (Ctrl+Alt) digita símbolo
		{
			PaeLicense.paePassword += obj.character;
			this.repaint();
		}
	});

	Password.setMouseCallback(function(event)
	{
		var onEye = event.x >= this.getWidth() - EYE_W;
		// highlight do olho: acende com o mouse em cima, apaga ao sair do campo (hover = false na saída)
		var eh = (onEye && event.hover) ? 1 : 0;
		if (this.data.eyeHover != eh)
		{
			this.data.eyeHover = eh;
			this.repaint();
		}
		if (!event.clicked)
			return;
		if (onEye && PaeLicense.paeBusy == 0)
			this.data.show = this.data.show == 1 ? 0 : 1;   // só muda a exibição; o foco continua no campo
		// destaque imediato (o evento de foco pode chegar depois) e teclado para este campo
		this.data.focused = 1;
		this.data.blink = 1;
		this.startTimer(500);
		this.repaint();
		this.grabFocus();
	});

	// O texto "Email" desenhado no overlay tem de sumir enquanto se digita. São dois avisos:
	//
	//  1. "updateEachKey": o HISE confere o texto do campo a cada 300 ms e chama este
	//     callback quando ele mudou. Funciona no Windows e no macOS.
	//  2. Callback de teclas (abaixo): no Windows avisa na hora de cada tecla. No macOS
	//     as letras digitadas NÃO passam por ele (o sistema entrega o texto direto ao
	//     campo), só teclas como Enter; por isso ele sozinho não bastava no Mac.
	//
	// Este callback é chamado tanto durante a digitação quanto ao confirmar (Enter ou
	// sair do campo). Texto diferente do último visto = ainda digitando: só redesenha.
	// Texto igual = confirmou: refaz o layout ("Use a different account") e vai para a senha.
	Email.set("updateEachKey", true);

	inline function onEmailControl(component, value)
	{
		local v = "" + value;

		if (v != paeEmailSeen)
		{
			paeEmailSeen = v;
			paeEmailTyping = v != "" ? 1 : 0;
			Overlay.repaint();
			return;
		}

		paeEmailTyping = 0;   // valor confirmado: o texto "Email" volta se o campo ficou vazio
		layout();
		if (Overlay.data.view == "signIn" && Overlay.get("visible"))
			Password.grabFocus();
	}
	Email.setControlCallback(onEmailControl);

	// "all_nonexclusive": o script é avisado da tecla e o campo continua recebendo-a.
	Email.setConsumedKeyPresses("all_nonexclusive");
	Email.setKeyPressCallback(function(obj)
	{
		if (obj.isFocusChange)
			return;

		if (obj.keyCode == 13)   // Enter → senha (o campo confirma o texto ao perder o foco)
		{
			if (PaeLicense.Overlay.data.view == "signIn" && PaeLicense.Overlay.get("visible"))
				PaeLicense.Password.grabFocus();
			return;
		}

		if (PaeLicense.paeEmailTyping == 0)
		{
			PaeLicense.paeEmailTyping = 1;
			PaeLicense.Overlay.repaint();
		}
	});

	// ---------------------------------------------------------------
	// Mouse no overlay: botões e links
	// ---------------------------------------------------------------
	Overlay.setMouseCallback(function(event)
	{
		var items = PaeLicense.paeItems;
		var over = "";
		var mi;
		for (mi = 0; mi < items.length; mi++)
		{
			var it = items[mi];
			var kind = it[4];
			if (kind != "primary" && kind != "secondary" && kind != "link" && kind != "row")
				continue;
			var r = PaeLicense.itemRect(it);
			if (kind == "row")
				r = PaeLicense.moveRect(r);
			if (event.x >= r[0] && event.x <= r[0] + r[2] && event.y >= r[1] && event.y <= r[1] + r[3])
				over = it[0];
		}

		// Highlight como no JUCE: o item sob o mouse acende (botão vermelho mais claro, contorno e link
		// mais brancos); ao sair do overlay (hover = false) ou enquanto ocupado, nada fica aceso.
		// Pressionado: o botão principal escurece até soltar.
		var lit = (event.hover && PaeLicense.paeBusy == 0) ? over : "";
		var held = this.data.down;
		if (event.clicked)
			held = lit;
		if (event.mouseUp || !event.hover)
			held = "";
		if (this.data.hover != lit || this.data.down != held)
		{
			this.data.hover = lit;
			this.data.down = held;
			this.repaint();
		}
		if (!event.clicked || over == "" || PaeLicense.paeBusy == 1)
			return;

		var view = this.data.view;
		if (over == "primary")
		{
			if (view == "fixIntro") { PaeLicense.paeFixMode = 1; PaeLicense.show("signIn"); }
			else PaeLicense.submit();
		}
		else if (over == "forgot")
			Engine.openWebsite(PaeLicense.SITE_URL + "/my-account/lost-password/");
		else if (over == "support")
			Engine.openWebsite(PaeLicense.SITE_URL + "/contact/");
		else if (over == "other")
		{
			PaeLicense.Email.setValue("");
			PaeLicense.paeEmailTyping = 0;
			PaeLicense.paeEmailSeen = "";
			PaeLicense.paePassword = "";
			PaeLicense.Password.data.show = 0;
			PaeLicense.layout();
			PaeLicense.Email.grabFocus();
		}
		else if (over == "offline")
			PaeLicense.show("offline");
		else if (over == "back")
		{
			if (view == "full") PaeLicense.logout();   // saiu da lista: esquece o token
			PaeLicense.paeFixMode = 0;
			PaeLicense.show(PaeLicense.homeView());
		}
		else if (over == "request")
			PaeLicense.saveRequest();
		else if (over == "import")
			PaeLicense.importLicense();
		else if (over.indexOf("row") == 0)
		{
			var idx = parseInt(over.substring(3, over.length));
			var c = PaeLicense.paeFullComputers[idx];
			if (isDefined(c) && !PaeLicense.isCooling(PaeLicense.paeFullNext))
				PaeLicense.moveHere(c.machine_id);
		}
	});

	// ---------------------------------------------------------------
	// Anti-tamper: a chave pública compilada precisa conter o prefixo conhecido
	// ---------------------------------------------------------------
	inline function nextTamperInterval()
	{
		return Math.floor(TAMPER_MIN_MS + Math.random() * (TAMPER_MAX_MS - TAMPER_MIN_MS));
	}

	inline function checkTamper()
	{
		if (!ul.contains(PUBLIC_KEY_PREFIX))
		{
			paeTampered = 1;
			setState(KEY_INVALID);
			paeOnTamper();
			return false;
		}
		return true;
	}

	tamperTimer.setTimerCallback(function()
	{
		PaeLicense.checkTamper();
		PaeLicense.tamperTimer.stopTimer();
		PaeLicense.tamperTimer.startTimer(PaeLicense.nextTamperInterval());
	});

	// ---------------------------------------------------------------
	// Defines: aviso dentro do HISE (no plugin exportado já estão compiladas)
	// ---------------------------------------------------------------
	inline function checkDefines()
	{
		if (!Engine.isHISE())
			return;
		local d = Engine.getExtraDefinitionsInBackend();
		local names = ["USE_COPY_PROTECTION", "USE_SCRIPT_COPY_PROTECTION", "HISE_DEACTIVATE_OVERLAY", "JUCE_USE_BETTER_MACHINE_IDS"];
		local missing = [];
		for (n in names)
			if (!isDefined(d[n]) || d[n] != 1)
				missing.push(n);
		if (missing.length > 0)
			Console.print("PaeLicense: ExtraDefinitions faltando ou != 1 (Settings > Project, Windows E OSX; reabra o projeto se editou o project_info.xml): " + missing.join(", "));
	}

	// ---------------------------------------------------------------
	// Boot
	// ---------------------------------------------------------------
	checkDefines();
	// e-mail lembrado (só disco local, nunca rede). Só no plugin exportado: no
	// editor do HISE o texto do campo é gravado no .hip ao salvar o projeto, e o
	// e-mail de quem desenvolve iria junto para o repositório.
	Email.setValue(Engine.isHISE() ? "" : loadEmail());
	paeEmailSeen = "" + Email.getValue();
	checkTamper();
	refresh();
	tamperTimer.startTimer(nextTamperInterval());
}
