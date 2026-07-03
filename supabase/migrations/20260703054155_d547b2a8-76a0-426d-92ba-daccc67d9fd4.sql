-- Allow claimants to upload/read their own claim attachments even before
-- they are recognised collaborators on the task. Path shape:
--   {taskId}/claims/{claimId}/{filename}
CREATE POLICY "task-evidence claim upload by claimant"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'task-evidence'
  AND split_part(name, '/', 2) = 'claims'
  AND EXISTS (
    SELECT 1 FROM public.task_contribution_claims c
    WHERE c.id = (split_part(name, '/', 3))::uuid
      AND c.claimant_id = auth.uid()
  )
);

CREATE POLICY "task-evidence claim read by claimant or reviewer"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'task-evidence'
  AND split_part(name, '/', 2) = 'claims'
  AND EXISTS (
    SELECT 1 FROM public.task_contribution_claims c
    WHERE c.id = (split_part(name, '/', 3))::uuid
      AND (
        c.claimant_id = auth.uid()
        OR public.can_see_task(auth.uid(), c.task_id)
      )
  )
);
