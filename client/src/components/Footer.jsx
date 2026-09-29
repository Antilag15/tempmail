import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 py-8 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row">
        <p>© {new Date().getFullYear()} TempMail · Disposable, receive-only email.</p>
        <nav className="flex gap-4">
          <Link className="hover:text-slate-900 dark:hover:text-white" to="/faq">FAQ</Link>
          <Link className="hover:text-slate-900 dark:hover:text-white" to="/privacy">Privacy</Link>
          <Link className="hover:text-slate-900 dark:hover:text-white" to="/terms">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}
