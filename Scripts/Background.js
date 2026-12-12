//Background Image
const var pnlContainerBG = Content.getComponent("pnlContainerBG");

pnlContainerBG.loadImage("{PROJECT_FOLDER}BG.png", "bc");

pnlContainerBG.setPaintRoutine(function(g)
{
	var a = this.getLocalBounds(0);

	g.drawImage("bc", a, 0, 0);

});

const var pnlFolder = Content.getComponent("pnlFolder");

pnlFolder.loadImage("{PROJECT_FOLDER}PLATE_360x300.png", "bc");

pnlFolder.setPaintRoutine(function(g)
{
	var a = this.getLocalBounds(0);

	g.drawImage("bc", a, 0, 0);

});

const var pnlAbout = Content.getComponent("pnlAbout");

pnlAbout.loadImage("{PROJECT_FOLDER}PLATE_360x500.png", "bc");

pnlAbout.setPaintRoutine(function(g)
{
	var a = this.getLocalBounds(0);

	g.drawImage("bc", a, 0, 0);

});