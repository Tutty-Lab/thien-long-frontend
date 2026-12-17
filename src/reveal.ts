import {useEffect} from 'react';

const parts = '.rh-panel > *, .rh-welcome > div > *, .rh-cards > *, .rh-team-text > *, .rh-gallery figure, .rh-posts > li, .rh-arrival > *';

/**
 * Parts further down rise into place once they are scrolled into view (styles: restaurant-home.css, "Motion").
 * Nothing on screen at the start is hidden, and without JavaScript the whole page is simply there.
 */
export function useReveal() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(entries => entries.filter(entry => entry.isIntersecting).forEach(({target}, index) => {
      const element = target as HTMLElement;
      observer.unobserve(element);
      element.style.transitionDelay = `${Math.min(index, 5) * 70}ms`;
      element.dataset.reveal = 'in';
      setTimeout(() => { delete element.dataset.reveal; element.style.transitionDelay = ''; }, 1300); // gives the element its own transitions back
    }), {rootMargin: '0px 0px -8% 0px'});
    document.querySelectorAll<HTMLElement>(parts).forEach(element => {
      if (element.getBoundingClientRect().top < innerHeight) return;
      element.dataset.reveal = 'wait';
      observer.observe(element);
    });
    return () => {
      observer.disconnect();
      document.querySelectorAll<HTMLElement>('[data-reveal]').forEach(element => { delete element.dataset.reveal; });
    };
  }, []);
}
