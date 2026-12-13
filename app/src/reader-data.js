// The dictionary stays in the same offline file. Only parse it when a view
// asks for it, then expose a regular mutable object for the supplementary data.
function readCourse() {
  const course = JSON.parse(document.getElementById('app-data').textContent);
  const source = document.getElementById('reader-lexicon');
  Object.defineProperty(course, 'dict', {
    configurable: true, enumerable: true,
    get() {
      const dict = JSON.parse(source.textContent);
      Object.defineProperty(course, 'dict', { value: dict, writable: true, enumerable: true, configurable: true });
      source.remove();
      return dict;
    }
  });
  return course;
}
