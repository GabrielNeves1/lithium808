; Lithium 808 — instalador Windows (VST3 + samples) — identidade Pro Audio Elements
; Estetica igual a do Helium Reverb: fundo Studio Black, texto branco, vermelho de sinal #D80000.
; No [Code] as cores vao em BGR: $00BBGGRR (ex.: #D80000 = $000000D8).
; Comportamento igual ao do instalador 1.0.0: MESMO AppId e MESMA pasta, para instalar por cima.
; Compilar: "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" Installer\Lithium808.iss
; Antes, exportar o VST3 pelo HISE (Binaries\Compiled\VST3\lithium808.vst3).

#define MyAppName      "Lithium 808"
#define MyAppVersion   "1.1.0"
#define MyAppPublisher "Pro Audio Elements"
#define MyAppURL       "https://proaudioelements.com/"
; Pasta de instalacao: continua "Lithium808" (sem espaco), como na 1.0.0
#define MyDirName      "Lithium808"
; Pasta do plugin em %APPDATA%\Pro Audio Elements\ (licenca, presets, LinkWindows)
#define MyPluginFolder "lithium808"
; Subpasta de samples dentro de {app}
#define MySamplesSubdir "Samples"
; VST3 exportado pelo HISE: um arquivo unico (nao e bundle), relativo a este script
#define MyVst3Name     "lithium808.vst3"
#define MyVst3         SourcePath + "\..\Binaries\Compiled\VST3\" + MyVst3Name
; Monolitos (.ch1), a mesma pasta do instalador 1.0.0
#define MySamples      SourcePath + "\..\Samples\SamplesFinal"
#define MyImages       "E:\Pro Audio Elements\Installer img\lithium808"

[Setup]
; NAO mudar: e o AppId da 1.0.0 que os clientes ja tem instalada
AppId={{3F9C3F41-9C9E-4A0A-8F5D-47A1E0C5B808}}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={commoncf}\VST3\{#MyDirName}
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#SourcePath}\output
OutputBaseFilename=Lithium808_{#MyAppVersion}_Windows
SetupIconFile=E:\Pro Audio Elements\Identidade Visual\Instalador\Pr.ico
UninstallDisplayIcon={app}\Pr.ico
UninstallDisplayName={#MyAppName} {#MyAppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=no
; Arte do produto (lateral nas telas de boas-vindas/fim; icone no canto das demais).
; Varias resolucoes: o Inno escolhe a certa para cada escala de tela (100/125/150/200%).
WizardImageFile={#MyImages}\wizard_164x314.bmp,{#MyImages}\wizard_205x393.bmp,{#MyImages}\wizard_246x471.bmp,{#MyImages}\wizard_328x628.bmp
WizardSmallImageFile={#MyImages}\small_55x55.bmp,{#MyImages}\small_69x69.bmp,{#MyImages}\small_83x83.bmp,{#MyImages}\small_110x110.bmp
WizardImageStretch=no

[Languages]
Name: "english";    MessagesFile: "compiler:Default.isl"
Name: "german";     MessagesFile: "compiler:Languages\German.isl"
Name: "japanese";   MessagesFile: "compiler:Languages\Japanese.isl"
Name: "portuguese"; MessagesFile: "compiler:Languages\Portuguese.isl"

[Messages]
english.WelcomeLabel1=Lithium 808
english.WelcomeLabel2=This will install [name/ver] (VST3) on your computer.%n%nAfter installing, open your DAW, rescan plugins and sign in with your Pro Audio Elements account to activate.
english.FinishedHeadingLabel=Lithium 808 is installed
english.FinishedLabelNoIcons=Open your DAW, rescan plugins and sign in with your Pro Audio Elements account to activate.%n%nWhere Sound Meets Science.
german.WelcomeLabel1=Lithium 808
german.WelcomeLabel2=Dieser Assistent installiert [name/ver] (VST3) auf Ihrem Computer.%n%nÖffnen Sie nach der Installation Ihre DAW, scannen Sie die Plugins neu und melden Sie sich mit Ihrem Pro Audio Elements-Konto an, um das Plugin zu aktivieren.
german.FinishedHeadingLabel=Lithium 808 ist installiert
german.FinishedLabelNoIcons=Öffnen Sie Ihre DAW, scannen Sie die Plugins neu und melden Sie sich mit Ihrem Pro Audio Elements-Konto an, um das Plugin zu aktivieren.%n%nWhere Sound Meets Science.
japanese.WelcomeLabel1=Lithium 808
japanese.WelcomeLabel2=このウィザードは [name/ver] (VST3) をコンピューターにインストールします。%n%nインストール後、DAW を開いてプラグインを再スキャンし、Pro Audio Elements アカウントでサインインしてアクティベートしてください。
japanese.FinishedHeadingLabel=Lithium 808 のインストールが完了しました
japanese.FinishedLabelNoIcons=DAW を開いてプラグインを再スキャンし、Pro Audio Elements アカウントでサインインしてアクティベートしてください。%n%nWhere Sound Meets Science.
portuguese.WelcomeLabel1=Lithium 808
portuguese.WelcomeLabel2=Este assistente vai instalar o [name/ver] (VST3) no seu computador.%n%nDepois de instalar, abra sua DAW, atualize a lista de plugins e entre com sua conta Pro Audio Elements para ativar.
portuguese.FinishedHeadingLabel=Lithium 808 instalado
portuguese.FinishedLabelNoIcons=Abra sua DAW, atualize a lista de plugins e entre com sua conta Pro Audio Elements para ativar.%n%nWhere Sound Meets Science.

[CustomMessages]
; Erros ao gravar o LinkWindows (%1 = caminho)
english.LinkDirError=Could not create the folder:%n%1%n%nLithium 808 will not find its samples. Run the installer again or contact support.
english.LinkFileError=Could not write the samples location file:%n%1%n%nLithium 808 will not find its samples. Run the installer again or contact support.
german.LinkDirError=Der Ordner konnte nicht erstellt werden:%n%1%n%nLithium 808 kann seine Samples nicht finden. Führen Sie das Installationsprogramm erneut aus oder wenden Sie sich an den Support.
german.LinkFileError=Die Datei mit dem Speicherort der Samples konnte nicht geschrieben werden:%n%1%n%nLithium 808 kann seine Samples nicht finden. Führen Sie das Installationsprogramm erneut aus oder wenden Sie sich an den Support.
japanese.LinkDirError=フォルダーを作成できませんでした:%n%1%n%nLithium 808 はサンプルを見つけられません。インストーラーをもう一度実行するか、サポートにお問い合わせください。
japanese.LinkFileError=サンプルの場所を記録するファイルを書き込めませんでした:%n%1%n%nLithium 808 はサンプルを見つけられません。インストーラーをもう一度実行するか、サポートにお問い合わせください。
portuguese.LinkDirError=Não foi possível criar a pasta:%n%1%n%nO Lithium 808 não vai encontrar os samples. Execute o instalador de novo ou fale com o suporte.
portuguese.LinkFileError=Não foi possível gravar o arquivo com o local dos samples:%n%1%n%nO Lithium 808 não vai encontrar os samples. Execute o instalador de novo ou fale com o suporte.

[InstallDelete]
; Atualizacao limpa: remove o VST3 e os samples anteriores antes de copiar os novos
; (sem isto sobrariam monolitos velhos de uma versao anterior)
Type: files;          Name: "{app}\{#MyVst3Name}"
Type: filesandordirs; Name: "{app}\{#MySamplesSubdir}"

[Files]
; VST3 (arquivo unico)
Source: "{#MyVst3}"; DestDir: "{app}"; Flags: ignoreversion
; Samples (monolitos .ch1) -> {app}\Samples
Source: "{#MySamples}\*"; DestDir: "{app}\{#MySamplesSubdir}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "E:\Pro Audio Elements\Identidade Visual\Instalador\Pr.ico"; DestDir: "{app}"; Flags: ignoreversion
; Logo da PAE exibido nas telas de boas-vindas e de conclusao (nao e instalado)
Source: "{#MyImages}\pae_logo.bmp"; Flags: dontcopy

[UninstallDelete]
; A licenca (lithium808.license_x64 e .old), os presets e o account.json em
; %APPDATA%\Pro Audio Elements NAO sao removidos: so o LinkWindows sai de la.
Type: files;          Name: "{app}\{#MyVst3Name}"
Type: filesandordirs; Name: "{app}\{#MySamplesSubdir}"
Type: files;          Name: "{app}\Pr.ico"
Type: dirifempty;     Name: "{app}"
Type: files;          Name: "{userappdata}\Pro Audio Elements\{#MyPluginFolder}\LinkWindows"

[Code]
const
  PAE_BG      = $000A0A0A;  // #0A0A0A Studio Black
  PAE_PANEL   = $00141414;  // #141414 campos
  PAE_RED     = $000000D8;  // #D80000 vermelho de sinal
  PAE_WHITE   = $00FFFFFF;
  PAE_GRAY    = $00B4B4B4;  // #B4B4B4 texto secundario

// Logo horizontal da PAE (480x166) no rodape de uma pagina, alinhado ao texto
procedure AddPaeLogo(Page: TNewNotebookPage; AlignTo: TControl);
var
  Img: TBitmapImage;
begin
  Img := TBitmapImage.Create(WizardForm);
  Img.Parent := Page;
  Img.Bitmap.LoadFromFile(ExpandConstant('{tmp}\pae_logo.bmp'));
  Img.BackColor := PAE_BG;
  Img.Stretch := True;
  Img.Width := ScaleX(200);
  Img.Height := ScaleY(69);
  Img.Left := AlignTo.Left;
  Img.Top := Page.Height - Img.Height - ScaleY(20);
end;

procedure InitializeWizard();
begin
  WizardForm.Font.Name := 'Segoe UI';
  WizardForm.Font.Size := 9;

  // Fundos
  WizardForm.Color := PAE_BG;
  WizardForm.MainPanel.Color := PAE_BG;
  WizardForm.InnerPage.Color := PAE_BG;
  WizardForm.WelcomePage.Color := PAE_BG;
  WizardForm.FinishedPage.Color := PAE_BG;
  WizardForm.SelectDirPage.Color := PAE_BG;
  WizardForm.ReadyPage.Color := PAE_BG;
  WizardForm.PreparingPage.Color := PAE_BG;
  WizardForm.InstallingPage.Color := PAE_BG;

  // Titulos em vermelho, textos em branco/cinza
  WizardForm.WelcomeLabel1.Font.Color := PAE_RED;
  WizardForm.WelcomeLabel2.Font.Color := PAE_WHITE;
  WizardForm.FinishedHeadingLabel.Font.Color := PAE_RED;
  WizardForm.FinishedLabel.Font.Color := PAE_WHITE;
  WizardForm.PageNameLabel.Font.Color := PAE_WHITE;
  WizardForm.PageDescriptionLabel.Font.Color := PAE_GRAY;
  WizardForm.SelectDirLabel.Font.Color := PAE_WHITE;
  WizardForm.SelectDirBrowseLabel.Font.Color := PAE_GRAY;
  WizardForm.DiskSpaceLabel.Font.Color := PAE_GRAY;
  WizardForm.ReadyLabel.Font.Color := PAE_WHITE;
  WizardForm.PreparingLabel.Font.Color := PAE_WHITE;
  WizardForm.StatusLabel.Font.Color := PAE_WHITE;
  WizardForm.FilenameLabel.Font.Color := PAE_GRAY;

  // Campos de texto
  WizardForm.DirEdit.Color := PAE_PANEL;
  WizardForm.DirEdit.Font.Color := PAE_WHITE;
  WizardForm.ReadyMemo.Color := PAE_PANEL;
  WizardForm.ReadyMemo.Font.Color := PAE_WHITE;

  // Fundo das imagens: sem a moldura branca em volta do icone do canto
  WizardForm.WizardSmallBitmapImage.BackColor := PAE_BG;
  WizardForm.WizardBitmapImage.BackColor := PAE_BG;
  WizardForm.WizardBitmapImage2.BackColor := PAE_BG;

  // Logo da PAE no rodape das telas de boas-vindas e de conclusao
  ExtractTemporaryFile('pae_logo.bmp');
  AddPaeLogo(WizardForm.WelcomePage, WizardForm.WelcomeLabel2);
  AddPaeLogo(WizardForm.FinishedPage, WizardForm.FinishedLabel);
end;

// LinkWindows: arquivo de texto que diz ao plugin onde estao os samples.
// Mesma logica do instalador 1.0.0: %APPDATA%\Pro Audio Elements\lithium808\LinkWindows
// com o caminho de {app}\Samples, sem quebra de linha.
procedure WriteLink(const FilePath, TargetPath: string);
begin
  if not ForceDirectories(ExtractFileDir(FilePath)) then
    MsgBox(FmtMessage(CustomMessage('LinkDirError'), [ExtractFileDir(FilePath)]), mbError, MB_OK)
  else
    if not SaveStringToFile(FilePath, TargetPath, False) then
      MsgBox(FmtMessage(CustomMessage('LinkFileError'), [FilePath]), mbError, MB_OK);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssDone then
    WriteLink(ExpandConstant('{userappdata}\Pro Audio Elements\{#MyPluginFolder}\LinkWindows'),
              ExpandConstant('{app}\{#MySamplesSubdir}'));
end;
