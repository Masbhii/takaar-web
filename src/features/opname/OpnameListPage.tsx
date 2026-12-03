import { zodResolver } from '@hookform/resolvers/zod';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ClipboardCheck, Info, Plus, X } from 'lucide-react';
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
import { COPY } from '../../copy/id';
import { formatDateTime } from '../../utils/format';

const SESSION_TONE: Record<OpnameSessionStatus, BadgeTone> = {
  OPEN: 'teal',
  COMPLETED: 'emerald',
  CANCELLED: 'slate',
};

const createSessionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, COPY.opname.sessionNameRequired)
    .max(120, COPY.opname.sessionNameMax),
});

type CreateSessionValues = z.infer<typeof createSessionSchema>;

function getDefaultSessionName(): string {
  const dateLabel = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());
  return COPY.opname.defaultSessionName(dateLabel);
}

export function OpnameListPage() {
  const { hasRole } = useAuth();
  const canStart = hasRole('ADMIN', 'STAFF');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [introDismissed, setIntroDismissed] = useState(false);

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
    defaultValues: { name: getDefaultSessionName() },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateSessionValues) => createOpnameSession({ name: values.name }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['opname'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      pushToast(COPY.opname.startedToast(created.name), 'success');
      setCreateOpen(false);
      void navigate(`/app/opname/${created.id}`);
    },
  });

  const sessions = sessionsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const openSession = sessions.find((session) => session.status === 'OPEN') ?? null;

  return (
    <div className="space-y-4">
      {!introDismissed ? (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-start gap-2.5">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-semibold text-slate-900">{COPY.opname.introCardTitle}</p>
              <p className="mt-0.5 text-slate-600">{COPY.opname.introCardBody}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setIntroDismissed(true);
            }}
            aria-label={COPY.opname.dismissIntro}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      ) : null}

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-slate-600">{COPY.opname.listIntro}</p>

        {canStart ? (
          openSession ? (
            <Link
              to={`/opname/${openSession.id}`}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <span>{COPY.opname.openWorkspace}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                createMutation.reset();
                reset({ name: getDefaultSessionName() });
                setCreateOpen(true);
              }}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{COPY.opname.startSession}</span>
            </button>
          )
        ) : null}
      </div>

      {openSession ? (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <ClipboardCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-medium text-teal-950">
                {COPY.opname.openSessionBanner(openSession.name)}
              </p>
              <p className="text-xs text-teal-800">
                {COPY.dashboard.startedBy(
                  openSession.createdBy,
                  formatDateTime(openSession.createdAt),
                )}
              </p>
            </div>
          </div>
          <Link
            to={`/opname/${openSession.id}`}
            className="inline-flex min-h-10 items-center gap-1 self-start rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 sm:self-auto"
          >
            <span>{COPY.opname.openWorkspace}</span>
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
              title={COPY.opname.emptyListTitle}
              description={COPY.opname.emptyListDesc}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.session}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.status}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.createdBy}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.createdAt}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.completedAt}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      {COPY.table.action}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {sessions.map((session) => (
                    <tr
                      key={session.id}
                      className={
                        session.status === 'OPEN'
                          ? 'bg-teal-50/40 hover:bg-teal-50/70'
                          : 'hover:bg-slate-50/80'
                      }
                    >
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <Link
                          to={`/opname/${session.id}`}
                          className="text-teal-700 hover:text-teal-900 hover:underline"
                        >
                          {session.name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge tone={SESSION_TONE[session.status]}>
                          {COPY.opnameStatus[session.status]}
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
                          className="text-xs font-medium text-teal-700 hover:text-teal-900"
                        >
                          {session.status === 'OPEN'
                            ? COPY.opname.continueCount
                            : COPY.opname.viewDetails}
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
        title={COPY.opname.createModalTitle}
        description={COPY.opname.createModalDesc}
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
            <label
              htmlFor="opname-session-name"
              className="block text-sm font-medium text-slate-700"
            >
              {COPY.opname.sessionNameLabel}
            </label>
            <input
              id="opname-session-name"
              type="text"
              placeholder={COPY.opname.sessionNamePlaceholder}
              {...register('name')}
              aria-invalid={Boolean(errors.name)}
              className="mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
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
              className="min-h-10 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {COPY.common.cancel}
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="min-h-10 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {createMutation.isPending ? COPY.opname.creating : COPY.opname.createSubmit}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
