(() => {
  const appStartup = document.querySelector("#appStartup");
  if (appStartup) appStartup.classList.add("is-ready");

  const menuButton = document.querySelector(".hm-menu-button");
  const navigation = document.querySelector("#hmNav");
  if (!menuButton || !navigation) return;

  function setMenuOpen(open) {
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    navigation.classList.toggle("open", open);
  }

  menuButton.addEventListener("click", () => {
    setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
  });

  navigation.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenuOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setMenuOpen(false);
  });
})();
