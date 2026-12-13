// ==========================================================================
// УНІВЕРСАЛЬНЕ ПЕРЕТЯГУВАННЯ ВСІХ ВІКОН-ВІДЖЕТІВ (МИШКА + СЕНСОРНА ДОШКА + ТЕЛЕФОН)
// ==========================================================================

function enableWidgetDrag(widget) {
  if (!widget || widget.dataset.dragReady === 'true') return;
  widget.dataset.dragReady = 'true';

  const header = widget.querySelector('.widget-header') || widget;

  // Критично важливо для телефонів і планшетів: забороняємо браузеру перехоплювати жест для прокрутки
  header.style.touchAction = 'none';
  header.style.userSelect = 'none';
  header.style.webkitUserSelect = 'none';

  header.addEventListener('pointerdown', (e) => {
    // Ігноруємо натискання на кнопки та поля всередині шапки
    if (e.target.closest('button, input, textarea, select')) return;

    // Піднімаємо активне вікно поверх інших віджетів
    if (typeof bringWidgetToFront === 'function') {
      bringWidgetToFront(widget);
    } else {
      document.querySelectorAll('.widget').forEach(w => (w.style.zIndex = '100'));
      widget.style.zIndex = '200';
    }

    // Фіксуємо реальні координати зліва, якщо було центрування через transform або прив'язка right
    const currentLeft = widget.offsetLeft;
    const currentTop = widget.offsetTop;
    widget.style.transform = 'none';
    widget.style.right = 'auto';
    widget.style.left = `${currentLeft}px`;
    widget.style.top = `${currentTop}px`;

    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = currentLeft;
    const startTop = currentTop;

    const canvas = document.getElementById('board-canvas');

    try {
      header.setPointerCapture(e.pointerId);
    } catch (err) {
      // Ігноруємо, якщо браузер у режимі емуляції не підтримує capture
    }

    function onPointerMove(moveEvent) {
      moveEvent.preventDefault();
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      const canvasWidth = canvas ? canvas.offsetWidth : window.innerWidth;
      const canvasHeight = canvas
        ? Math.max(canvas.offsetHeight, window.innerHeight)
        : Math.max(document.documentElement.scrollHeight, window.innerHeight);

      const minVisible = Math.min(80, widget.offsetWidth * 0.4);
      const maxLeft = canvasWidth - minVisible;
      const maxTop = canvasHeight - 50;

      const nextLeft = Math.max(-widget.offsetWidth + minVisible, Math.min(maxLeft, startLeft + dx));
      const nextTop = Math.max(0, Math.min(maxTop, startTop + dy));

      widget.style.left = `${nextLeft}px`;
      widget.style.top = `${nextTop}px`;
    }

    function stopDragging(upEvent) {
      try {
        if (upEvent && upEvent.pointerId !== undefined) {
          header.releasePointerCapture(upEvent.pointerId);
        }
      } catch (err) {}
      header.removeEventListener('pointermove', onPointerMove);
      header.removeEventListener('pointerup', stopDragging);
      header.removeEventListener('pointercancel', stopDragging);
    }

    header.addEventListener('pointermove', onPointerMove, { passive: false });
    header.addEventListener('pointerup', stopDragging);
    header.addEventListener('pointercancel', stopDragging);
  });
}

function makeWidgetsDraggable() {
  document.querySelectorAll('.widget').forEach(enableWidgetDrag);
}

document.addEventListener('DOMContentLoaded', () => {
  makeWidgetsDraggable();

  const dragObserver = new MutationObserver(() => {
    makeWidgetsDraggable();
  });
  dragObserver.observe(document.body, { childList: true, subtree: true });
});