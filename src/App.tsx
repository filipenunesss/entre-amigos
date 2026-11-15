import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Layout } from '@/app/layout'
import { HomePage } from '@/pages/home'
import { JoinPage } from '@/pages/join'
import { NotFoundPage } from '@/pages/not-found'
import { OrganizerPage } from '@/pages/organizer'
import { ParticipantPage } from '@/pages/participant'

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'convite/:code', element: <JoinPage /> },
      { path: 'organizar/:token', element: <OrganizerPage /> },
      { path: 'p/:token', element: <ParticipantPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
