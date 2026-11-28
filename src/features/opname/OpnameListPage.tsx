import { zodResolver } from '@hookform/resolvers/zod';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ClipboardCheck, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { createOpnameSession, listOpnameSessions } from '../../api/endpoints/opname';
import type { OpnameSessionStatus } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { EmptyState } from '../../components/EmptyState';
import { KeysetLoadMore } from '../../components/KeysetLoadMore';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ModalDialog } from '../../components/ModalDialog';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import { useToast } from '../../components/toastStore';
import { formatDateTime } from '../../utils/format';

const SESSION_TONE: Record<OpnameSessionStatus, BadgeTone> = {
  OPEN: 'indigo',
  COMPLETED: 'emerald',
  CANCELLED: 'slate',
};

const createSessionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Session name is required.')
    .max(120, 'Session name must be at most 120 characters.'),
});

type CreateSessionValues = z.infer<typeof createSessionSchema>;

export function OpnameListPage() {
  const { hasRole } = useAuth();
  const canStart = hasRole('ADMIN', 'STAFF');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);

  const sessionsQuery = useInfiniteQuery({
    queryKey: ['opname', 'sessions'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listOpnameSessions({ cursor: pageParam, limit: 25 }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateSessionValues>({
    resolver: zodResolver(createSessionSchema),
    defaultValues: { name: '' },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateSessionValues) => createOpnameSession({ name: values.name }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['opname'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      pushToast(`Started opname session "${created.name}".`, 'success');
      setCreateOpen(false);
      reset({ name: '' });
      void navigate(`/opname/${created.id}`);
    },
  });

  const sessions = sessionsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const openSession = sessions.find((session) => session.status === 'OPEN') ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-slate-600">
            Physical inventory count sessions with dry-run preview and atomic adjustment completion.
          </p>
        </div>

        {canStart ? (
          <button
            type="button"
            onClick={() => {
              createMutation.reset();
              reset({ name: '' });
              setCreateOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Start Opname Session</span>
          </button>
        ) : null}
      </div>

      {openSession ? (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <ClipboardCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-medium text-indigo-950">Open session: {openSession.name}</p>
              <p className="text-xs text-indigo-800">
                Started by {openSession.createdBy} on {formatDateTime(openSession.createdAt)}
              </p>
            </div>
          </div>
          <Link
            to={`/opname/${openSession.id}`}
            className="inline-flex items-center gap-1 self-start rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 sm:self-auto"
          >
            <span>Open workspace</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      <ProblemBanner error={sessionsQuery.error} />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {sessionsQuery.isLoading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : sessions.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={ClipboardCheck}
              title="No opname sessions"
              description="Start a stock opname session to record physical counts and reconcile stock."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Session
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Created By
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Created At
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Completed
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Workspace
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {sessions.map((session) => (
                    <tr
                      key={session.id}
                      className={
                        session.status === 'OPEN'
                          ? 'bg-indigo-50/40 hover:bg-indigo-50/70'
                          : 'hover:bg-slate-50/80'
                      }
                    >
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <Link
                          to={`/opname/${session.id}`}
                          className="text-indigo-600 hover:text-indigo-800 hover:underline"
                        >
                          {session.name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge tone={SESSION_TONE[session.status]}>
                          {session.status}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                        {session.createdBy}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {formatDateTime(session.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {session.completedAt
                          ? `${formatDateTime(session.completedAt)} (${session.completedBy ?? '—'})`
                          : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <Link
                          to={`/opname/${session.id}`}
                          className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                        >
                          {session.status === 'OPEN' ? 'Continue count' : 'View details'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <KeysetLoadMore
              hasNextPage={sessionsQuery.hasNextPage}
              isFetchingNextPage={sessionsQuery.isFetchingNextPage}
              onLoadMore={() => {
                void sessionsQuery.fetchNextPage();
              }}
              itemCount={sessions.length}
            />
          </>
        )}
      </div>

      <ModalDialog
        open={createOpen}
        title="Start Opname Session"
        description="Only one opname session can be OPEN at a time."
        onClose={() => {
          setCreateOpen(false);
        }}
        maxWidthClassName="max-w-md"
      >
        <form
          onSubmit={(e) =>
            void handleSubmit((values) => {
              createMutation.mutate(values);
            })(e)
          }
          className="space-y-4"
          noValidate
        >
          <ProblemBanner error={createMutation.error} />

          <div>
            <label htmlFor="opname-session-name" className="block text-sm font-medium text-slate-700">
              Session Name
            </label>
            <input
              id="opname-session-name"
              type="text"
              placeholder="Q4 Warehouse Cycle Count"
              {...register('name')}
              aria-invalid={Boolean(errors.name)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
            />
            {errors.name ? (
              <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => {
                setCreateOpen(false);
              }}
              disabled={createMutation.isPending}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {createMutation.isPending ? 'Starting...' : 'Start session'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
