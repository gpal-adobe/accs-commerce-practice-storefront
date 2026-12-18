export function moveInstrumentation(from, to) {
  [...from.attributes].forEach(({ name, value }) => {
    if (name.startsWith('data-aue-') || name.startsWith('data-richtext-')) {
      to.setAttribute(name, value);
      from.removeAttribute(name);
    }
  });
}

export default function decorate(block) {
  const list = document.createElement('ul');
  [...block.children].forEach((row) => {
    const item = document.createElement('li');
    moveInstrumentation(row, item);
    [...row.children].forEach((cell) => item.append(cell));
    const [image, heading, text] = item.children;
    image?.classList.add('reassurance-panel-image');
    heading?.classList.add('reassurance-panel-heading');
    text?.classList.add('reassurance-panel-text');
    if (heading && !heading.querySelector('h1, h2, h3, h4, h5, h6')) {
      heading.setAttribute('role', 'heading');
      heading.setAttribute('aria-level', '3');
    }
    list.append(item);
  });
  block.replaceChildren(list);
}
