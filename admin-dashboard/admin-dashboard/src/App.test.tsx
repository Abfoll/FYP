import React from 'react';
import { render, screen } from '@testing-library/react';

jest.mock('react-router-dom', () => ({
  BrowserRouter: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Navigate: () => null,
  Outlet: () => null,
  Route: ({ element }: { element?: React.ReactNode }) => <>{element}</>,
  Routes: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useLocation: () => ({ pathname: '/' }),
  useNavigate: () => jest.fn()
}));

const App = require('./App').default;

test('renders admin dashboard shell', () => {
  render(<App />);
  const titleElement = screen.getByText(/school bus tracker - admin dashboard/i);
  expect(titleElement).toBeInTheDocument();
});
