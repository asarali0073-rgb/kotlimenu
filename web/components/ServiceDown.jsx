export default function ServiceDown({ name }) {
  return (
    <div role="alert" className="card border-red-900 p-6 text-sm text-red-300">
      The {name} is not responding right now. Check that its container is running (<code>docker ps</code>) and reload this page.
    </div>
  );
}
