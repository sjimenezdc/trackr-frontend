import { RouterProvider, type RouterProviderProps } from 'react-router/dom';

interface Props {
  router: RouterProviderProps['router'];
}

export function App({ router }: Props) {
  return <RouterProvider router={router} />;
}
