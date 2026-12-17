import { Link } from 'react-router-dom';

export default function PageHead({ title, intro, crumb }) {
  return (
    <section className="page-head">
      <div className="container">
        <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link> <span>/</span> <span aria-current="page">{crumb || title}</span></nav>
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </div>
    </section>
  );
}
