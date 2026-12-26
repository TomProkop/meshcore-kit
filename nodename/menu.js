// The menus in the bar close after a choice, a tap elsewhere and Escape.
const closeMenus = except => {
  for (const menu of document.querySelectorAll('nav details')) if (menu !== except) menu.open = false;
};
document.addEventListener('pointerdown', ({ target }) => closeMenus(target.closest('nav details')), true);
document.addEventListener('keydown', ({ key }) => key === 'Escape' && closeMenus());
for (const list of document.querySelectorAll('nav ul')) list.addEventListener('click', () => closeMenus());
