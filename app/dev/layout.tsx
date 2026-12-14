import { notFound } from 'next/navigation';

/** /dev/* are local test pages: they 404 on the live site. */
export default function DevLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === 'production') notFound();
  return children;
}
