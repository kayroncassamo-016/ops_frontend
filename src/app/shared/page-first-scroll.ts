import { DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';

/**
 * `deltaMode` 1 conta linhas (Firefox); 0 conta píxeis. Sem isto o Firefox
 * ficava ~16× mais lento.
 */
const LINE_HEIGHT_PX = 16;

/** Píxeis de um «tique» de roda, seja qual for a unidade que o browser reporta. */
function pixelsOf(event: WheelEvent): number {
  if (event.deltaMode === 1) return event.deltaY * LINE_HEIGHT_PX;
  // `deltaMode` 2 conta ecrãs — raro, mas tomado à letra dava um salto absurdo.
  if (event.deltaMode === 2) return event.deltaY * window.innerHeight;
  return event.deltaY;
}

/**
 * Duas fases ao descer a roda sobre uma lista com scroll próprio: primeiro sobe a
 * PÁGINA, até a ÂNCORA encostar ao topo do ecrã; só depois corre a lista.
 *
 * Por omissão o browser faz o contrário — a caixa interior consome a roda toda e a
 * página nunca se mexe, deixando a lista encaixotada a meio do ecrã com milhares
 * de linhas lá dentro e metade do ecrã por aproveitar.
 *
 * A âncora não é a lista: é o que tem de ficar à vista quando o scroll assenta.
 * Nos resultados da validação são os separadores — parar directamente na tabela
 * deixava o operador sem a forma de mudar de vista, com a lista a preencher o ecrã
 * todo e sem nada por cima que dissesse onde estava.
 *
 * A subida é o mesmo caminho ao contrário: a lista recua primeiro e a página só
 * depois. O browser encadearia sozinho, mas só depois de uma pausa — o *scroll
 * latching* prende o gesto ao primeiro elemento que o consome —, e ficar preso a
 * meio caminho parece avaria. Por isso trata-se explicitamente.
 *
 * Não se toca no arrastar da barra de scroll nem nas teclas.
 *
 * Nota: só cobre a roda do rato e o trackpad (evento `wheel`). Num ecrã táctil o
 * gesto é `touchmove` e mantém-se o comportamento nativo do browser.
 *
 * Porte de `client/src/shared/usePageFirstScroll.ts`. Em React eram duas refs
 * passadas ao hook; aqui a caixa é o elemento onde a directiva está posta, e a
 * âncora entra por input. O `host` do Angular trata do add/removeEventListener,
 * mas **não** de `passive: false` — e sem isso o `preventDefault` é ignorado,
 * por isso o listener é registado à mão.
 */
@Directive({
  selector: '[appPageFirstScroll]',
})
export class PageFirstScrollDirective {
  /** O que tem de encostar ao topo do ecrã antes de a lista começar a correr. */
  readonly anchor = input.required<HTMLElement | undefined>({ alias: 'appPageFirstScroll' });

  constructor() {
    const box = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    const onWheel = (event: WheelEvent) => {
      const delta = pixelsOf(event);
      const distanceToTop = this.anchor()?.getBoundingClientRect().top ?? 0;
      // Quanto a página ainda pode descer. Sem esta condição havia uma zona morta:
      // se a página chegasse ao fim com a âncora a um ou dois píxeis do topo — e
      // chega, porque a lista é dimensionada para preencher o ecrã —, o gesto era
      // desviado para uma página que já não anda e a lista NUNCA começava a correr.
      const pageRoom = document.documentElement.scrollHeight - innerHeight - window.scrollY;

      // A descer com a âncora ainda abaixo do topo: anda a página, a lista espera.
      // Nunca se ultrapassa o ponto de encosto — o gesto para exactamente lá.
      if (delta > 0 && distanceToTop > 0 && pageRoom > 0) {
        event.preventDefault();
        window.scrollBy(0, Math.min(delta, distanceToTop, pageRoom));
        return;
      }

      // A subir com a lista já no início: desce a página em vez de o gesto ficar
      // preso pelo latching da roda.
      if (delta < 0 && box.scrollTop <= 0 && window.scrollY > 0) {
        event.preventDefault();
        window.scrollBy(0, Math.max(delta, -window.scrollY));
      }
    };

    box.addEventListener('wheel', onWheel, { passive: false });
    inject(DestroyRef).onDestroy(() => box.removeEventListener('wheel', onWheel));
  }
}
