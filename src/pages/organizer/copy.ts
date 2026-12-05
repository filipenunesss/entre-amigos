import type { AdminView } from "@/services/api";
import { defineCopy } from "@/i18n/locale";

export const copy = defineCopy({
  pt: {
    eyebrow: "Painel do organizador",
    hello: "Olá,",
    panelIntro: "Este é o seu painel de organizador",
    closeEdit: "Fechar edição",
    edit: "Editar grupo",
    panelLink: "Link do painel",
    createdTitle: "Grupo criado! Agora convide a turma",
    privateTitle: "Seu acesso de organizador",
    panelLinkDescription:
      "Este link dá acesso total ao grupo, então não envie para os participantes. Guarde nas suas notas. Se perder, é só abrir sua lista de desejos pelo botão na sua linha em Participantes.",
    copyPanelLink: "Copiar meu link de organizador",
    panelCopied: "Link de organizador copiado. Não compartilhe.",
    gate: {
      title: "Este é o painel de quem organiza",
      message: (name: string) =>
        `Este link dá controle total sobre "${name}": adicionar e remover pessoas, sortear e excluir o grupo. Se alguém te enviou este link para participar, entre pelo convite.`,
      join: "Entrar pelo convite",
      confirm: "Sou quem organiza",
    },
    infoUpdated: "Informações atualizadas",
    inviteTitle: "Convide a turma",
    inviteDescription:
      "Quem abrir o link entra no grupo com o próprio nome. A lista abaixo se atualiza sozinha.",
    inviteCode: "Código do convite",
    copyInvite: "Copiar convite",
    inviteCopied: "Convite copiado",
    progress: {
      label: "Andamento",
      invite: "Convidar",
      draw: "Sortear",
      allSeen: "Todos viram",
      done: " (concluído)",
      current: " (etapa atual)",
      inviteMore: (n: number) =>
        `Convide pelo menos mais ${n} ${n === 1 ? "pessoa" : "pessoas"} para poder sortear.`,
      ready: "Quando todos tiverem entrado, é só fazer o sorteio.",
      notSeen: (pending: number, total: number) =>
        `${pending} de ${total} ainda não ${pending === 1 ? "viu" : "viram"} quem tirou.`,
    },
    editTitle: "Editar informações",
    saveChanges: "Salvar alterações",
    participants: {
      title: "Participantes",
      wishlists: "Listas prontas",
      seen: "Já viram seu amigo secreto",
      of: "de",
      added: (name: string) =>
        `${name} foi adicionado. Envie o link de acesso.`,
      removeTitle: (name: string) => `Remover ${name}?`,
      removeMessage:
        "A pessoa sai do grupo e o link pessoal dela deixa de funcionar.",
      remove: "Remover",
      removeLabel: (name: string) => `Remover ${name}`,
      removed: (name: string) => `${name} foi removido`,
      resetTitle: (name: string) => `Gerar novo link para ${name}?`,
      resetMessage:
        "O link atual da pessoa deixa de funcionar. Envie o novo para ela abrir.",
      resetRevealedMessage:
        "O link atual da pessoa deixa de funcionar, e ela verá de novo quem tirou pelo novo link. Ele só abre uma vez: se alguém abrir antes dela, ela vai saber.",
      reset: "Gerar novo link",
      resetLabel: (name: string) => `Gerar novo link para ${name}`,
      resetDone: (name: string) => `Novo link gerado. Envie para ${name}.`,
      you: "você",
      makeWishlist: "Fazer lista",
      editWishlist: "Editar minha lista de desejos",
      wishlistLabel: "Abrir minha lista de desejos",
      hasWishlist: "Fez a lista",
      noWishlist: "Sem lista",
      linkActive: "Link ativo",
      linkNotOpened: "Link ainda não aberto",
      hasPin: "Criou PIN",
      noPin: "Sem PIN",
      revealed: "Já viu quem tirou",
      notRevealed: "Ainda não viu",
      copyLink: (name: string) => `Copiar link de ${name}`,
      newNameLabel: "Nome de quem você quer adicionar",
      placeholder: "Exemplo: Sarah",
      colorsPlaceholder: "Exemplo: Tio Rafa",
      add: "Adicionar",
      addHint:
        "Para quem não vai abrir o convite. O link que você envia funciona uma única vez: no primeiro acesso ele vira o link pessoal da pessoa, que nem você vê.",
    },
    exclusions: {
      title: "Quem não pode tirar quem",
      description:
        "Opcional. Útil para casais ou para quem já sabe o presente um do outro.",
      added: (a: string, b: string) => `${a} e ${b} não vão se tirar`,
      pair: (a: string, b: string) => `${a} e ${b}`,
      removed: "Restrição removida",
      removeLabel: (a: string, b: string) =>
        `Remover restrição entre ${a} e ${b}`,
      first: "Primeira pessoa",
      second: "Segunda pessoa",
      choose: "Escolha alguém",
      doesNotDraw: "não tira",
      add: "Adicionar",
      hint: "Vale para os dois lados: nenhum dos dois vai tirar o outro.",
    },
    draw: {
      confirmTitle: (n: number) => `Sortear entre ${n} pessoas?`,
      withoutWishlist: (n: number) =>
        `${n} ${n === 1 ? "pessoa ainda não fez" : "pessoas ainda não fizeram"} a lista de desejos, mas dá para fazer depois. Após o sorteio, ninguém mais entra no grupo, e ele não pode ser desfeito depois que alguém, inclusive você, ver o resultado.`,
      closesGroup:
        "Após o sorteio, ninguém mais entra no grupo. E, assim que alguém ver quem tirou, inclusive você, ele não pode mais ser desfeito.",
      confirm: "Sortear agora",
      done: "Sorteio feito!",
      undoTitle: "Desfazer o sorteio?",
      undoMessage:
        "O resultado atual é apagado e o grupo volta a aceitar pessoas. Será preciso sortear de novo.",
      undoConfirm: "Desfazer",
      undone: "Sorteio desfeito",
      drawnTitle: "Sorteio feito!",
      drawnDescription:
        "Agora é com a turma: cada um descobre quem tirou pelo próprio link. O segredo está guardado, nem você sabe quem tirou quem.",
      seeMine: "Ver quem eu tirei",
      locked:
        "Como alguém já viu quem tirou (inclusive quem organiza), o sorteio não pode mais ser desfeito.",
      undo: "Desfazer sorteio",
      redraw: "Sortear novamente",
      redrawTitle: "Sortear novamente?",
      redrawMessage: (n: number) =>
        `Todos os ${n} resultados atuais são apagados e um novo sorteio é feito na hora, evitando repetir quem tirou quem. Cada pessoa vai precisar abrir o próprio link de novo para ver quem tirou. Não dá para voltar ao resultado anterior.`,
      redrawConfirm: "Sortear novamente",
      redrawn: "Novo sorteio feito! Avise a turma para abrir os links de novo.",
      redrawHint: "Disponível porque todos já viram quem tiraram.",
      redrawLocked:
        "Para sortear novamente, todos precisam ver quem tiraram primeiro.",
      title: "Sortear",
      missing: (n: number) =>
        `Faltam ${n} ${n === 1 ? "pessoa" : "pessoas"} para poder sortear.`,
      ready:
        "Quando todos tiverem entrado, faça o sorteio. Você pode desfazer depois, se precisar.",
      run: "Fazer o sorteio",
    },
    oncaGame: {
      notSeen: (pending: number, total: number) =>
        `${pending} de ${total} ainda não ${pending === 1 ? "viu" : "viram"} a própria posição.`,
      seen: "Já viram a posição",
      revealed: "Já viu a posição",
      confirmTitle: (n: number) => `Sortear a fila entre ${n} pessoas?`,
      confirmMessage:
        "Cada pessoa recebe uma posição na fila. Depois do sorteio, ninguém mais entra no grupo, mas você pode desfazer ou sortear de novo quando quiser.",
      drawnDescription:
        "Cada um vê a própria posição pelo link. Depois que você vir a sua, a fila completa aparece aqui embaixo para você avisar quem está sem celular e salvar o cartão.",
      seeMine: "Ver minha posição",
      undoMessage: "A fila atual é apagada e o grupo volta a aceitar pessoas.",
      redrawMessage: (n: number) =>
        `A fila das ${n} pessoas é sorteada de novo na hora. Cada um vai ver a nova posição pelo próprio link.`,
      redrawn: "Fila sorteada de novo! Avise a turma para abrir os links.",
      ready:
        "Quando todos tiverem entrado, sorteie a fila. Você pode desfazer depois, se precisar.",
      queueTitle: "A fila",
      queueDescription:
        "Na ordem da fila. Quem tirou o 1º começa e tem a última chance de troca.",
      notSeenYet: "Ainda não viu",
      added: "Link ainda não aberto",
      you: "você",
      saveCard: "Salvar cartão da fila",
    },
    colorsGame: {
      notSeen: (pending: number, total: number) =>
        `${pending} de ${total} ainda não ${pending === 1 ? "viu" : "viram"} a própria cor.`,
      seen: "Já viram a cor",
      revealed: "Já viu a cor",
      notRevealed: "Ainda não viu",
      openMyPage: "Abrir minha página",
      myPageLabel: "Abrir minha página de participante",
      confirmTitle: (n: number) => `Sortear as cores entre ${n} pessoas?`,
      confirmMessage:
        "Cada pessoa recebe uma cor diferente. Depois do sorteio, ninguém mais entra no grupo, mas você pode desfazer ou sortear de novo quando quiser.",
      drawnDescription:
        "Cada um descobre a própria cor pelo link. Depois de ver, todos veem as cores da turma.",
      seeMine: "Ver minha cor",
      undoMessage:
        "As cores atuais são apagadas e o grupo volta a aceitar pessoas e mudanças na paleta.",
      redrawMessage: (n: number) =>
        `As ${n} cores atuais são trocadas na hora, e ninguém fica com a mesma cor de antes. Cada pessoa vai ver a nova cor pelo próprio link.`,
      redrawn: "Cores sorteadas de novo! Avise a turma para abrir os links.",
      ready:
        "Quando todos tiverem entrado, sorteie as cores. Você pode desfazer depois, se precisar.",
      missingColors: (n: number) =>
        `Faltam ${n} ${n === 1 ? "cor" : "cores"} na paleta para sortear.`,
    },
    colors: {
      title: "Cores",
      description: "Cada pessoa tira uma cor diferente desta paleta.",
      count: (people: number, colors: number) =>
        `${people} ${people === 1 ? "pessoa" : "pessoas"} · ${colors} ${colors === 1 ? "cor" : "cores"}`,
      missing: (n: number) =>
        `Faltam ${n} ${n === 1 ? "cor" : "cores"}: adicione uma cor própria ou troque a paleta.`,
      presetsLabel: "Paletas prontas",
      presets: {
        rainbow: "Arco-íris",
        christmas: "Natal",
        pastel: "Pastel",
      } as Record<string, string>,
      presetHint: "Trocar a paleta mantém as suas cores próprias.",
      removeLabel: (name: string) => `Tirar ${name} da paleta`,
      removed: (name: string) => `${name} saiu da paleta`,
      customTitle: "Criar uma cor",
      customName: "Nome da cor",
      customPlaceholder: "Exemplo: Verde-Palmeiras",
      customPick: "Tom da cor",
      customPickHint: "Escolher o tom",
      customPickChange: "Trocar o tom",
      add: "Adicionar",
      added: (name: string) => `${name} entrou na paleta`,
      similar: (name: string) =>
        `Parecida demais com ${name}. A turma pode confundir.`,
      duplicateName: "Já existe uma cor com esse nome",
      nameRequired: "Dê um nome à cor",
      full: "A paleta chegou ao limite de 30 cores.",
      assignedTitle: "Quem ficou com cada cor",
      hiddenHint: "As cores estão ocultas. Toque no olho para ver.",
      hiddenColor: "Oculta",
      showColors: "Mostrar as cores",
      hideColors: "Ocultar as cores",
      saved: "Paleta atualizada",
    },
    deleteGroup: {
      title: (name: string) => `Excluir "${name}"?`,
      message:
        "O grupo, os participantes, as listas de desejos e o sorteio são apagados para sempre. Não dá para desfazer.",
      confirm: "Excluir grupo",
      done: "Grupo excluído",
      button: "Excluir grupo",
    },
  },
  en: {
    eyebrow: "Organizer panel",
    hello: "Hi,",
    panelIntro: "This is your organizer panel",
    closeEdit: "Done editing",
    edit: "Edit group",
    panelLink: "Panel link",
    createdTitle: "Group created! Now invite everyone",
    privateTitle: "Your organizer access",
    panelLinkDescription:
      "This link gives full access to the group, so don't send it to the participants. Save it in your notes. If you lose it, just open your wishlist from the button on your row under Participants.",
    copyPanelLink: "Copy my organizer link",
    panelCopied: "Organizer link copied. Don't share it.",
    gate: {
      title: "This is the organizer panel",
      message: (name: string) =>
        `This link gives full control over "${name}": adding and removing people, running the draw and deleting the group. If someone sent you this link so you could take part, join through the invite instead.`,
      join: "Join through the invite",
      confirm: "I'm the organizer",
    },
    infoUpdated: "Details updated",
    inviteTitle: "Invite everyone",
    inviteDescription:
      "Anyone who opens the link joins the group with their own name. The list below updates on its own.",
    inviteCode: "Invite code",
    copyInvite: "Copy invite",
    inviteCopied: "Invite copied",
    progress: {
      label: "Progress",
      invite: "Invite",
      draw: "Draw",
      allSeen: "All revealed",
      done: " (done)",
      current: " (current step)",
      inviteMore: (n: number) =>
        `Invite at least ${n} more ${n === 1 ? "person" : "people"} to run the draw.`,
      ready: "Once everyone's in, just run the draw.",
      notSeen: (pending: number, total: number) =>
        `${pending} of ${total} haven't seen who they got yet.`,
    },
    editTitle: "Edit details",
    saveChanges: "Save changes",
    participants: {
      title: "Participants",
      wishlists: "Wishlists",
      seen: "Saw their secret santa",
      of: "of",
      added: (name: string) => `${name} was added. Send them their link.`,
      removeTitle: (name: string) => `Remove ${name}?`,
      removeMessage:
        "They'll leave the group and their personal link will stop working.",
      remove: "Remove",
      removeLabel: (name: string) => `Remove ${name}`,
      removed: (name: string) => `${name} was removed`,
      resetTitle: (name: string) => `Create a new link for ${name}?`,
      resetMessage:
        "Their current link will stop working. Send them the new one to open.",
      resetRevealedMessage:
        "Their current link will stop working, and they'll see who they drew again through the new one. It opens only once: if someone opens it first, they'll know.",
      reset: "Create new link",
      resetLabel: (name: string) => `Create a new link for ${name}`,
      resetDone: (name: string) => `New link created. Send it to ${name}.`,
      you: "you",
      makeWishlist: "Make list",
      editWishlist: "Edit my wishlist",
      wishlistLabel: "Open my wishlist",
      hasWishlist: "Has a wishlist",
      noWishlist: "No wishlist",
      linkActive: "Link active",
      linkNotOpened: "Link not opened yet",
      hasPin: "PIN set",
      noPin: "No PIN",
      revealed: "Saw who they got",
      notRevealed: "Hasn't seen yet",
      copyLink: (name: string) => `Copy ${name}'s link`,
      newNameLabel: "Name of the person you want to add",
      placeholder: "Example: Sarah",
      colorsPlaceholder: "Example: Uncle Ray",
      add: "Add",
      addHint:
        "For people who won't open the invite. The link you send works only once: when it's first opened, it becomes their personal link, which not even you can see.",
    },
    exclusions: {
      title: "Who can't draw whom",
      description:
        "Optional. Handy for couples or for people who already know each other's gift.",
      added: (a: string, b: string) => `${a} and ${b} won't draw each other`,
      pair: (a: string, b: string) => `${a} and ${b}`,
      removed: "Rule removed",
      removeLabel: (a: string, b: string) =>
        `Remove rule between ${a} and ${b}`,
      first: "First person",
      second: "Second person",
      choose: "Choose someone",
      doesNotDraw: "doesn't draw",
      add: "Add",
      hint: "It works both ways: neither of them will draw the other.",
    },
    draw: {
      confirmTitle: (n: number) => `Draw among ${n} people?`,
      withoutWishlist: (n: number) =>
        `${n} ${n === 1 ? "person hasn't" : "people haven't"} made a wishlist yet, but they can do it later. After the draw, no one else can join the group, and it can't be undone once anyone, you included, sees the result.`,
      closesGroup:
        "After the draw, no one else can join the group. Once anyone sees who they got, you included, it can no longer be undone.",
      confirm: "Draw now",
      done: "Draw complete!",
      undoTitle: "Undo the draw?",
      undoMessage:
        "The current result will be erased and the group will accept people again. You'll need to draw again.",
      undoConfirm: "Undo",
      undone: "Draw undone",
      drawnTitle: "Draw complete!",
      drawnDescription:
        "Now it's everyone's turn: each person finds out who they got through their own link. The secret is safe, not even you know who got whom.",
      seeMine: "See who I got",
      locked:
        "Someone has already seen who they got (organizer included), so the draw can no longer be undone.",
      undo: "Undo draw",
      redraw: "Draw again",
      redrawTitle: "Draw again?",
      redrawMessage: (n: number) =>
        `All ${n} current results will be erased and a new draw will run right away, avoiding repeating who got whom. Everyone will need to open their own link again to see who they got. The previous result can't be restored.`,
      redrawConfirm: "Draw again",
      redrawn: "New draw complete! Tell everyone to open their links again.",
      redrawHint: "Available because everyone has seen who they got.",
      redrawLocked: "To draw again, everyone needs to see who they got first.",
      title: "Draw",
      missing: (n: number) =>
        `${n} more ${n === 1 ? "person" : "people"} needed to run the draw.`,
      ready:
        "Once everyone's in, run the draw. You can undo it later if you need to.",
      run: "Run the draw",
    },
    oncaGame: {
      notSeen: (pending: number, total: number) =>
        `${pending} of ${total} haven't seen their place yet.`,
      seen: "Saw their place",
      revealed: "Saw their place",
      confirmTitle: (n: number) => `Draw the line among ${n} people?`,
      confirmMessage:
        "Everyone gets a place in line. After the draw, no one else can join, but you can undo or draw again anytime.",
      drawnDescription:
        "Each person sees their place through their own link. Once you see yours, the full line shows up below so you can tell people without a phone and save the card.",
      seeMine: "See my place",
      undoMessage:
        "The current line is erased and the group accepts people again.",
      redrawMessage: (n: number) =>
        `The line of ${n} people is drawn again right away. Everyone will see their new place through their own link.`,
      redrawn: "Line drawn again! Tell everyone to open their links.",
      ready:
        "Once everyone's in, draw the line. You can undo it later if you need to.",
      queueTitle: "The line",
      queueDescription:
        "In line order. Number 1 starts and gets the last chance to swap.",
      notSeenYet: "Hasn't seen yet",
      added: "Link not opened yet",
      you: "you",
      saveCard: "Save line card",
    },
    colorsGame: {
      notSeen: (pending: number, total: number) =>
        `${pending} of ${total} haven't seen their color yet.`,
      seen: "Saw their color",
      revealed: "Saw their color",
      notRevealed: "Hasn't seen yet",
      openMyPage: "Open my page",
      myPageLabel: "Open my participant page",
      confirmTitle: (n: number) => `Draw colors among ${n} people?`,
      confirmMessage:
        "Everyone gets a different color. After the draw, no one else can join, but you can undo or draw again anytime.",
      drawnDescription:
        "Each person finds out their color through their own link. Once they see it, they also see everyone else’s colors.",
      seeMine: "See my color",
      undoMessage:
        "The current colors are erased and the group accepts people and palette changes again.",
      redrawMessage: (n: number) =>
        `All ${n} current colors are swapped right away, and no one keeps the same color. Everyone will see their new color through their own link.`,
      redrawn: "Colors drawn again! Tell everyone to open their links.",
      ready:
        "Once everyone's in, draw the colors. You can undo it later if you need to.",
      missingColors: (n: number) =>
        `The palette needs ${n} more ${n === 1 ? "color" : "colors"} to draw.`,
    },
    colors: {
      title: "Colors",
      description: "Each person draws a different color from this palette.",
      count: (people: number, colors: number) =>
        `${people} ${people === 1 ? "person" : "people"} · ${colors} ${colors === 1 ? "color" : "colors"}`,
      missing: (n: number) =>
        `${n} more ${n === 1 ? "color" : "colors"} needed: add your own color or switch palettes.`,
      presetsLabel: "Ready-made palettes",
      presets: {
        rainbow: "Rainbow",
        christmas: "Christmas",
        pastel: "Pastel",
      } as Record<string, string>,
      presetHint: "Switching palettes keeps your own colors.",
      removeLabel: (name: string) => `Remove ${name} from the palette`,
      removed: (name: string) => `${name} was removed from the palette`,
      customTitle: "Create a color",
      customName: "Color name",
      customPlaceholder: "Example: Mint green",
      customPick: "Shade",
      customPickHint: "Pick the shade",
      customPickChange: "Change the shade",
      add: "Add",
      added: (name: string) => `${name} was added to the palette`,
      similar: (name: string) =>
        `Too close to ${name}. People may mix them up.`,
      duplicateName: "There is already a color with this name",
      nameRequired: "Give the color a name",
      full: "The palette has reached the limit of 30 colors.",
      assignedTitle: "Who got each color",
      hiddenHint: "Colors are hidden. Tap the eye to see them.",
      hiddenColor: "Hidden",
      showColors: "Show colors",
      hideColors: "Hide colors",
      saved: "Palette updated",
    },
    deleteGroup: {
      title: (name: string) => `Delete "${name}"?`,
      message:
        "The group, participants, wishlists and draw will be erased for good. This can't be undone.",
      confirm: "Delete group",
      done: "Group deleted",
      button: "Delete group",
    },
  },
});

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Algo deu errado";
}

export interface ContentProps {
  token: string;
  view: AdminView;
  reload: () => Promise<unknown>;
}
