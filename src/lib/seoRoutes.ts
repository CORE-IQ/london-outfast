/**
 * Routes that must never appear in search results: admin, auth, transactional
 * steps and internal test pages.
 *
 * This is the single source of truth for the robots meta tag. It is applied by
 * SchemaManager, which owns the one <Helmet> instance for the app — mounting a
 * second Helmet elsewhere to add a robots tag does not work: react-helmet-async
 * emits only one instance's tags, so the second is silently dropped. That is
 * exactly what happened to the previous <NoIndex /> component, which meant every
 * "private" page shipped `index, follow` to Googlebot instead.
 */
export const NOINDEX_PATHS: readonly string[] = [
  '/auth',
  '/cms',
  '/create-account',
  '/account-created',
  '/client-portal',
  '/thank-you',
  '/email-test',
  '/brief-plan',
  '/quote-plan',
  '/brief-submitted',
  '/quote-submitted',
  '/configurator',
  '/hometest1',
  '/hometest2',
];

export const isNoIndexPath = (pathname: string): boolean => {
  const clean =
    pathname.endsWith('/') && pathname !== '/' ? pathname.slice(0, -1) : pathname;
  return NOINDEX_PATHS.some((p) => clean === p || clean.startsWith(`${p}/`));
};
