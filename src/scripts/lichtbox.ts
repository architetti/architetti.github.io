// Lightbox für Galerien und Bildreihen (PhotoSwipe): jedes Element mit [data-pswp] ist eine Gruppe, durch die man
// blättern kann. Die Bilder sind Links <a href="großes Bild" data-pswp-width data-pswp-height> – ohne JS öffnen sie
// einfach das große Bild.
import PhotoSwipeLightbox from 'photoswipe/lightbox';
import 'photoswipe/style.css';
import { bewegt } from './effekte';

let fertig = false;

export function lichtbox() {
  if (fertig) return;
  fertig = true;
  document.querySelectorAll<HTMLElement>('[data-pswp]').forEach((gruppe) => {
    const kasten = new PhotoSwipeLightbox({
      gallery: gruppe,
      children: 'a[data-pswp-width]',
      pswpModule: () => import('photoswipe'),
      bgOpacity: 0.97,
      showHideAnimationType: bewegt() ? 'zoom' : 'none',
      zoomAnimationDuration: bewegt() ? 280 : false,
      padding: { top: 28, bottom: 28, left: 14, right: 14 },
      closeTitle: 'Schließen',
      zoomTitle: 'Vergrößern',
      arrowPrevTitle: 'Vorheriges Bild',
      arrowNextTitle: 'Nächstes Bild',
      errorMsg: 'Das Bild kann nicht geladen werden.',
    });
    kasten.init();
  });
}
