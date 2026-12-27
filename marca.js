// No Lift Works — contatos do site da marca. Trocar aqui vale para todas as páginas.
// whatsapp: só números, com 55 + DDD (ex.: "5511999998888"). Vazio = os botões abrem o Direct do Instagram.
const NLW = { whatsapp: "", instagram: "noliftworks" };

document.querySelectorAll("[data-wa]").forEach(a => {
  const msg = a.dataset.wa || "Olá! Vim pelo site da No Lift Works.";
  a.href = NLW.whatsapp ? `https://wa.me/${NLW.whatsapp}?text=${encodeURIComponent(msg)}` : `https://ig.me/m/${NLW.instagram}`;
  a.target = "_blank";
  a.rel = "noopener";
});
document.querySelectorAll("[data-ig]").forEach(a => {
  a.href = `https://instagram.com/${NLW.instagram}`;
  a.target = "_blank";
  a.rel = "noopener";
});
document.querySelectorAll("[data-year]").forEach(e => (e.textContent = new Date().getFullYear()));
// menu do celular: fecha ao escolher
document.querySelectorAll(".menu .drop a").forEach(a => a.addEventListener("click", () => a.closest("details").open = false));
