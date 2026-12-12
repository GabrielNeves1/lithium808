// Definir os botões e painéis
const var FXButtons = [Content.getComponent("ButtonFolder"),
                       Content.getComponent("ButtonAbout"),];

const var Panels = [Content.getComponent("pnlFolder"),
                    Content.getComponent("pnlAbout"),];

const var holder = Content.getComponent("Holder");
holder.showControl(false);

// Função para controlar os botões e mostrar o painel correspondente
inline function onFXButtonsControl(component, value)
{
    local idx = FXButtons.indexOf(component);
    
    // Mostrar apenas o painel correspondente ao botão clicado
    for (b in FXButtons)
    {
        Panels[FXButtons.indexOf(b)].showControl(FXButtons.indexOf(b) == idx);
        
        // Desativar os outros botões
        if (FXButtons.indexOf(b) != idx)
            b.setValue(false);
    }
    
    // Exibir ou esconder o holder (área que detecta o clique fora)
    holder.showControl(value);
}

// Configurar callbacks para os botões
for (b in FXButtons)
    b.setControlCallback(onFXButtonsControl);

// Callback para fechar os painéis quando o usuário clicar fora (no holder)
holder.setMouseCallback(function(event)
{
    if (event.mouseUp)
    {
        // Desativar todos os botões e esconder os painéis
        for (b in FXButtons)
        {
            b.setValue(false);
            b.changed();
        }
        
        // Esconder todos os painéis
        for (p in Panels)
        {
            p.showControl(false);
        }
        
        // Esconder o holder
        holder.showControl(false);
    }
});