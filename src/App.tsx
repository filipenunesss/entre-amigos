import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Layout } from '@/app/layout'
import { RouteError } from '@/app/route-error'
import { LoadingState } from '@/components/ui/states'
import { HomePage } from '@/pages/home'

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <LoadingState />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'create', lazy: async () => ({ Component: (await import('@/pages/create')).CreatePage }) },
      { path: 'invite/:code', lazy: async () => ({ Component: (await import('@/pages/join')).JoinPage }) },
      { path: 'organizer/:token', lazy: async () => ({ Component: (await import('@/pages/organizer')).OrganizerPage }) },
      { path: 'participant/:token', lazy: async () => ({ Component: (await import('@/pages/participant')).ParticipantPage }) },
      { path: 'claim/:token', lazy: async () => ({ Component: (await import('@/pages/claim')).ClaimPage }) },
      { path: 'recover', lazy: async () => ({ Component: (await import('@/pages/recover')).RecoverPage }) },
      { path: 'feedback', lazy: async () => ({ Component: (await import('@/pages/feedback')).FeedbackPage }) },
      { path: 'admin', lazy: async () => ({ Component: (await import('@/pages/admin')).AdminPage }) },
      { path: '*', lazy: async () => ({ Component: (await import('@/pages/not-found')).NotFoundPage }) },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
