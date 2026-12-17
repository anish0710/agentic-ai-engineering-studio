export default {
  summary:
    'Replace API keys with cloud identity, scope model access to named models and regions, keep model traffic on a private network path, prove who invoked what from audit logs, and isolate tenants so neither credentials nor retrieval can cross a boundary.',
  difficulty: 'advanced',
  estMinutes: 100,
  whyInterviewersAsk: [
    'Security review is where enterprise AI projects stall; interviewers want someone who can pass it, not just build the demo.',
    'Least-privilege IAM, private endpoints and audit trails are standard cloud questions now asked with a model in the middle.',
    'Multi-tenant SaaS roles probe tenant isolation in retrieval, the most common real-world data leak in RAG systems.',
    'It shows you understand what encryption and private networking actually protect, and what they do not.',
  ],
  keyTerms: [
    { term: 'Workload identity', definition: 'An identity attached to the running service (ECS task role, Lambda role, GKE workload identity, Azure managed identity) that receives short-lived credentials automatically, so no secret is stored.' },
    { term: 'Least privilege', definition: 'Grant only the actions, resources and conditions a principal needs: here, invoke these two model ARNs in this region via this endpoint.' },
    { term: 'Resource ARN', definition: 'The identifier IAM policies match on, e.g. arn:aws:bedrock:ap-south-1::foundation-model/anthropic.claude-3-haiku-20240307-v1:0.' },
    { term: 'VPC interface endpoint / PrivateLink', definition: 'A private IP inside your VPC that forwards to an AWS service (bedrock-runtime) without traversing the internet. Equivalents: Private Service Connect (GCP), Private Endpoint (Azure).' },
    { term: 'Endpoint policy', definition: 'An IAM-style policy attached to a VPC endpoint that limits which principals, actions and resources may pass through it.' },
    { term: 'Audit trail', definition: 'Immutable records of API calls: AWS CloudTrail, Google Cloud Audit Logs, Azure Activity/diagnostic logs. Model invocation logging additionally captures prompts and outputs.' },
    { term: 'Tenant isolation', definition: 'Guarantee that one customer\'s data, credentials, quotas and retrieval results can never be seen or consumed by another.' },
    { term: 'Customer-managed key (CMK/CMEK)', definition: 'An encryption key you own in KMS / Cloud KMS / Key Vault that the platform uses for data at rest, so you can audit use and revoke it.' },
  ],
  concept: {
    analogy:
      'A hospital. Staff do not share one master key taped to the door (an **API key**); each person has a **badge** tied to their role (**workload identity**) that opens only the rooms they need (**least privilege**). Internal corridors connect the wards without going outside (**private connectivity**). Every badge swipe is logged (**audit**). Each patient\'s records live in their own locked cabinet (**tenant isolation**), and the hospital, not the cabinet maker, holds the keys to those cabinets (**customer-managed keys**).',
    plain:
      'On a managed platform your application proves who it is with the cloud\'s identity system, not with a secret string. You write a policy that says exactly which models it may call and from where. You route the calls through a private endpoint so they never touch the internet, and you rely on the cloud\'s audit logs to answer "who called which model, when". If you serve many customers, you make sure their documents, credentials and costs cannot mix, especially in retrieval.',
    precise:
      '**Identity:** a principal (role, service account, managed identity) obtains short-lived credentials from the platform (STS, metadata server, Entra ID) and signs each request; authorisation evaluates identity policies, resource policies, permission boundaries, organisation guardrails (SCPs / org policies) and endpoint policies. **Network:** an interface endpoint gives the service a private IP and private DNS in your network; combined with no internet gateway/NAT and an endpoint policy, model traffic stays on the provider backbone. **Audit:** control-plane and invocation calls are recorded with principal, source IP/endpoint, model and time; prompt/response content is recorded only if you enable invocation logging, which then becomes sensitive data itself. **Tenancy:** silo (account/project per tenant), pool (shared resources, tenant-scoped credentials and row-level filters) or bridge (mix).',
    internals: [
      {
        heading: '1. From API key to workload identity',
        body:
          '| Platform | Runtime identity | Model-invoke permission |\n|---|---|---|\n| AWS Bedrock | IAM role on ECS task / Lambda / EC2 / EKS (IRSA or Pod Identity) | `bedrock:InvokeModel`, `bedrock:InvokeModelWithResponseStream` on model or inference-profile ARNs (Converse uses the same actions) |\n| Google Vertex AI | Service account via GKE Workload Identity / Cloud Run identity | `roles/aiplatform.user` (or a custom role with `aiplatform.endpoints.predict`) |\n| Azure AI Foundry | Managed identity via Entra ID | **Cognitive Services OpenAI User** / **Azure AI User** role on the resource |\n\nCredentials rotate automatically, are scoped to one workload, and every call is attributable. Once this works, **disable key-based auth** (Azure `disableLocalAuth`) so a leaked key cannot be used at all.',
      },
      {
        heading: '2. Least privilege for model access',
        body:
          'Scope along four axes: **which models** (explicit ARNs, never `*`), **which regions** (resource ARNs plus `aws:RequestedRegion`), **which actions** (invoke only; no `bedrock:*` that would allow creating provisioned throughput or custom models) and **which path** (`aws:SourceVpce` so the call only works through your endpoint). Add an organisation-level deny (SCP / org policy) for unapproved models so a team cannot grant itself access. Cross-region inference profiles need the profile ARN **and** the foundation-model ARNs in each destination region.',
      },
      {
        heading: '3. Private connectivity: what it buys and costs',
        body:
          '**Buys:** no internet egress path for prompts (no NAT, no firewall exception), endpoint policies as an extra choke point, network-level evidence for auditors, protection from data exfiltration via other public endpoints when combined with VPC Service Controls (GCP). **Costs:** per-endpoint hourly and per-GB charges, private DNS setup per VPC, more complex multi-account networking (shared endpoints via Transit Gateway or hub VPCs) and harder local development. It does **not** encrypt anything extra (TLS already does) and does not change the provider\'s retention terms.',
      },
      {
        heading: '4. Tenant isolation patterns',
        body:
          '| Pattern | How | Strength | Cost |\n|---|---|---|---|\n| Silo | Account / project / subscription per tenant | Strongest; separate quotas, keys, bills | Many accounts to operate |\n| Pool | Shared platform, tenant id on every row and vector, row-level security, scoped STS sessions | Efficient | One missing filter leaks data |\n| Bridge | Pool for small tenants, silo for regulated ones | Pragmatic | Two code paths |\n\nThe classic RAG leak is a vector search that forgets the tenant filter. Enforce the filter **below** application code (Postgres RLS, per-tenant index/namespace, per-tenant knowledge base or metadata filter injected by the server from the authenticated identity, never from the request body).',
      },
      {
        heading: '5. Encryption and customer-managed keys',
        body:
          'All three encrypt in transit (TLS) and at rest by default with provider keys. **CMKs** (AWS KMS, Cloud KMS CMEK, Azure Key Vault) let you control and audit key use for stored artefacts: custom/fine-tuned models, knowledge bases and vector stores, agent session data, invocation logs, batch inputs/outputs. They do not encrypt data while the model is processing it in memory. Revoking the key makes those artefacts unreadable, which is a useful kill switch and also an outage risk.',
      },
    ],
  },
  animations: [
    {
      title: 'A private, least-privilege model call',
      nodes: [
        { id: 'task', label: 'ECS task', sub: 'private subnet, no NAT', icon: 'container' },
        { id: 'sts', label: 'Task role', sub: 'short-lived creds', icon: 'shield' },
        { id: 'vpce', label: 'VPC endpoint', sub: 'bedrock-runtime', icon: 'api' },
        { id: 'bedrock', label: 'Bedrock', sub: 'ap-south-1', icon: 'llm' },
        { id: 'trail', label: 'CloudTrail', sub: '+ invocation logs', icon: 'eye' },
      ],
      steps: [
        { from: 'task', to: 'sts', label: 'Fetch role credentials', detail: 'The SDK reads temporary credentials from the container credentials endpoint. They expire in hours and are never written to config.' },
        { from: 'task', to: 'vpce', label: 'Converse via private DNS', detail: 'bedrock-runtime.ap-south-1.amazonaws.com resolves to a private IP in the VPC because private DNS is enabled on the endpoint. There is no route to the internet.' },
        { from: 'vpce', to: 'vpce', label: 'Endpoint policy check', detail: 'The endpoint policy only allows bedrock:InvokeModel for approved model ARNs from principals in this account.' },
        { from: 'vpce', to: 'bedrock', label: 'IAM authorisation', detail: 'Bedrock evaluates the role policy: the model ARN must be listed and aws:SourceVpce must equal this endpoint, so the same role cannot be used from a laptop.' },
        { from: 'bedrock', to: 'task', label: 'Response', detail: 'Output and usage return over the same private path.' },
        { from: 'bedrock', to: 'trail', label: 'Audit record', detail: 'CloudTrail records principal, model id, source endpoint and time. If invocation logging is on, prompts and outputs go to an S3 bucket encrypted with your KMS key.' },
      ],
    },
    {
      title: 'Tenant-safe retrieval',
      nodes: [
        { id: 'user', label: 'User of tenant A', icon: 'user' },
        { id: 'api', label: 'API', sub: 'verifies JWT', icon: 'server' },
        { id: 'db', label: 'Postgres + pgvector', sub: 'row-level security', icon: 'db' },
        { id: 'llm', label: 'Model', icon: 'llm' },
      ],
      steps: [
        { from: 'user', to: 'api', label: 'Question + token', detail: 'The token carries tenant_id=A, signed by your identity provider. The request body is not trusted for tenant id.' },
        { from: 'api', to: 'db', label: 'SET app.tenant_id = A', detail: 'The API sets a session variable from the verified token, then runs the vector search with no tenant filter in the query itself.' },
        { from: 'db', to: 'db', label: 'RLS policy filters rows', detail: 'The database enforces tenant_id = current_setting(app.tenant_id), so even a buggy query cannot return tenant B chunks.' },
        { from: 'db', to: 'api', label: 'Tenant-A chunks only', detail: 'Only tenant A\'s top-k chunks come back.' },
        { from: 'api', to: 'llm', label: 'Prompt with A\'s context', detail: 'The model call is tagged with tenant A for cost attribution and logs.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Least-privilege IAM policy for two approved models',
      language: 'json',
      code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "InvokeApprovedModelsOnlyViaOurEndpoint",
      "Effect": "Allow",
      "Action": ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      "Resource": [
        "arn:aws:bedrock:ap-south-1::foundation-model/anthropic.claude-3-haiku-20240307-v1:0",
        "arn:aws:bedrock:ap-south-1::foundation-model/meta.llama3-8b-instruct-v1:0"
      ],
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "ap-south-1",
          "aws:SourceVpce": "vpce-0a1b2c3d4e5f67890"
        }
      }
    },
    {
      "Sid": "ApplyCompanyGuardrail",
      "Effect": "Allow",
      "Action": "bedrock:ApplyGuardrail",
      "Resource": "arn:aws:bedrock:ap-south-1:123456789012:guardrail/abc123xyz"
    }
  ]
}`,
      explanation:
        'Attach this to the **task role**, not the execution role. It allows invoking only two model versions, only in ap-south-1 and only through your VPC endpoint (so stolen credentials do not work from outside). Note what is absent: no `bedrock:*`, no provisioned throughput, no custom-model creation. Converse and ConverseStream are authorised by these same InvokeModel actions. Model ids are examples; use what your catalog offers in your region.',
    },
    {
      title: 'Create a private endpoint for bedrock-runtime',
      language: 'bash',
      code: `REGION=ap-south-1
VPC_ID=vpc-0123456789abcdef0
SUBNETS="subnet-aaa subnet-bbb"
SG=sg-0abc1234   # allows 443 inbound from the app subnets only

aws ec2 create-vpc-endpoint \\
  --region $REGION \\
  --vpc-id $VPC_ID \\
  --vpc-endpoint-type Interface \\
  --service-name com.amazonaws.$REGION.bedrock-runtime \\
  --subnet-ids $SUBNETS \\
  --security-group-ids $SG \\
  --private-dns-enabled \\
  --policy-document file://endpoint-policy.json

# From a task in a private subnet with NO NAT gateway, the call must still work:
dig +short bedrock-runtime.$REGION.amazonaws.com   # expect 10.x.x.x private IPs
aws bedrock-runtime converse --region $REGION \\
  --model-id anthropic.claude-3-haiku-20240307-v1:0 \\
  --messages '[{"role":"user","content":[{"text":"ping"}]}]'`,
      explanation:
        'With **private DNS** enabled, the normal SDK hostname resolves to private IPs in your VPC, so application code does not change. The proof that traffic stays private is twofold: `dig` returns private addresses, and the call succeeds from a subnet with no internet route. CloudTrail then shows the `vpcEndpointId` on the event. Repeat for `bedrock` (control plane) or `bedrock-agent-runtime` if you use those APIs.',
      output: '10.0.12.34\n10.0.13.56\n{\n  "output": {"message": {"role": "assistant", "content": [{"text": "Pong!"}]}},\n  "stopReason": "end_turn", ...\n}',
    },
    {
      title: 'Enforce tenant isolation in pgvector with row-level security',
      language: 'sql',
      code: `CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE chunks (
  id        bigserial PRIMARY KEY,
  tenant_id uuid NOT NULL,
  content   text NOT NULL,
  embedding vector(1024) NOT NULL
);
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX ON chunks (tenant_id);

ALTER TABLE chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE chunks FORCE ROW LEVEL SECURITY;   -- applies to the table owner too

CREATE POLICY tenant_isolation ON chunks
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);

-- The app connects as a non-superuser role and, per request/transaction:
BEGIN;
SET LOCAL app.tenant_id = '6f1c2a9e-0000-4000-8000-00000000000a';  -- from the verified JWT
SELECT id, content
FROM chunks
ORDER BY embedding <=> '[0.01, 0.02, ...]'::vector   -- query embedding
LIMIT 5;                                              -- only tenant A rows are visible
COMMIT;`,
      explanation:
        'The search query has **no tenant filter**, and still cannot return another tenant\'s rows, because Postgres applies the policy underneath. `SET LOCAL` scopes the setting to the transaction, which matters with connection pools. Superusers and roles with `BYPASSRLS` skip policies, so the app must use an ordinary role. For managed knowledge bases, the equivalent is a per-tenant knowledge base or a metadata filter that your server injects from the token.',
    },
    {
      title: 'Answer "who invoked which model?" from CloudTrail',
      language: 'python',
      code: `import json
from collections import Counter
from datetime import datetime, timedelta, timezone

import boto3

ct = boto3.client("cloudtrail", region_name="ap-south-1")
end = datetime.now(timezone.utc)
start = end - timedelta(hours=24)

calls = Counter()
paginator = ct.get_paginator("lookup_events")
for page in paginator.paginate(
    LookupAttributes=[{"AttributeKey": "EventSource", "AttributeValue": "bedrock.amazonaws.com"}],
    StartTime=start, EndTime=end,
):
    for e in page["Events"]:
        detail = json.loads(e["CloudTrailEvent"])
        if detail["eventName"] not in {"InvokeModel", "InvokeModelWithResponseStream", "Converse", "ConverseStream"}:
            continue
        who = detail["userIdentity"].get("arn", "?")
        model = (detail.get("requestParameters") or {}).get("modelId", "?")
        via = detail.get("vpcEndpointId", "public")
        calls[(who, model, via)] += 1

for (who, model, via), n in calls.most_common(10):
    print(f"{n:5}  {who.split('/')[-2] if '/' in who else who:30} {model:45} {via}")`,
      explanation:
        'CloudTrail records **identity, model id, time and network path**, not prompt content. Event history (`lookup_events`) covers 90 days of management events; for long-term retention and SQL, send a trail to S3 and query with Athena or CloudTrail Lake. If auditors need prompt and response content, enable Bedrock **model invocation logging** to S3/CloudWatch with a KMS key, and treat that bucket as sensitive data with its own retention policy. Equivalent sources: Cloud Audit Logs Data Access logs (enable them) on GCP, diagnostic settings on Azure.',
      output: '  412  support-api-task-role          anthropic.claude-3-haiku-20240307-v1:0        vpce-0a1b2c3d4e5f67890\n   37  support-api-task-role          meta.llama3-8b-instruct-v1:0                  vpce-0a1b2c3d4e5f67890\n    2  AWSReservedSSO_Admin_abc       anthropic.claude-3-haiku-20240307-v1:0        public',
    },
  ],
  gotchas: [
    { title: 'Execution role vs task role', body: 'On ECS the execution role pulls images and secrets; the **task role** is what your code uses. Granting Bedrock to the wrong one is the most common "works locally, AccessDenied in prod" cause.' },
    { title: 'Private endpoint but still a NAT gateway', body: 'If the subnet still has a NAT route, a misconfigured client (wrong region, private DNS off) silently goes over the internet. Remove the NAT for these subnets or block egress, and check `vpcEndpointId` in CloudTrail.' },
    { title: 'Invocation logs are a new copy of sensitive data', body: 'Turning on prompt/response logging for audit creates a dataset full of PII. Encrypt it with a CMK, restrict access, set retention, and include it in deletion requests.' },
    { title: 'Tenant id from the request body', body: 'Never trust a client-supplied tenant id for retrieval or cost attribution. Derive it from the verified token server-side and enforce it in the data layer.' },
    { title: 'CMK revocation is an outage switch', body: 'Disabling or deleting the key makes knowledge bases, custom models and logs unreadable. Protect key deletion with approval and a waiting period.' },
    { title: 'Wildcards in model resources', body: '`"Resource": "*"` on bedrock:InvokeModel lets any team call any newly enabled model, including expensive ones. Name the ARNs and deny the rest at the organisation level.' },
  ],
  productionReality:
    '**Typical failures:** AccessDenied after adopting a cross-region profile (destination-region ARNs missing), endpoint policies blocking a newly approved model, private DNS not enabled in a peered VPC so calls go public or fail, Data Access audit logs not enabled on GCP so there is no record of invocations, and RAG answers quoting another customer\'s documents because one code path skipped the tenant filter.\n\n**How to diagnose:** CloudTrail / Cloud Audit Logs / Azure diagnostic logs show the denied principal, action and resource; IAM policy simulator or Access Analyzer explains why. For tenancy, run an automated cross-tenant test in CI: create documents for tenants A and B and assert that no query authenticated as A ever returns a B chunk.',
  tradeoffs: [
    { option: 'Account/project per tenant (silo)', pros: 'Strongest isolation, per-tenant quotas, keys, bills, simple audits', cons: 'Operational overhead, quota requests per account', useWhen: 'Few large or regulated tenants' },
    { option: 'Shared platform with RLS and scoped credentials (pool)', pros: 'Cheap, simple to deploy, scales to many tenants', cons: 'Isolation depends on correct enforcement; noisy neighbours share quota', useWhen: 'Many small tenants with moderate sensitivity' },
    { option: 'Private endpoint everywhere', pros: 'No internet path, strong audit story', cons: 'Endpoint and DNS cost/complexity per VPC and region', useWhen: 'Regulated workloads, or any production in a locked-down VPC' },
  ],
  interview: [
    { level: 'basic', q: 'Why prefer cloud identity over API keys for model access?', a: 'Keys are long-lived shared secrets: they leak into repos and logs, are hard to rotate and cannot tell you which service used them. Workload identities give short-lived, automatically rotated credentials bound to one service, governed by IAM policies and recorded in the audit trail with a real principal. You can also then disable key auth entirely.' },
    { level: 'intermediate', q: 'Write, in words, a least-privilege policy for a support bot on Bedrock.', a: 'Allow only `bedrock:InvokeModel` and `InvokeModelWithResponseStream` (which cover Converse) on the explicit ARNs of the approved models in the approved region; require `aws:SourceVpce` to equal our endpoint; allow `bedrock:ApplyGuardrail` on our guardrail; nothing else. At the org level an SCP denies invocation of unapproved models, so a team cannot widen its own access.' },
    { level: 'intermediate', q: 'What does a VPC endpoint for Bedrock buy you, and what does it not?', a: 'It keeps model traffic off the internet: no NAT or firewall exception, a private IP with private DNS, an endpoint policy as an extra control, and evidence in CloudTrail. It does not add encryption beyond TLS, does not change the provider\'s retention or training terms, and does not stop an authorised principal from sending sensitive data. It costs per-endpoint hourly and per-GB fees and DNS complexity.' },
    { level: 'intermediate', q: 'How would an auditor confirm who invoked which model last quarter?', a: 'From CloudTrail (trail to S3 queried with Athena or CloudTrail Lake): principal ARN, event name (InvokeModel/Converse), model id, time, source endpoint. If they need content, from model invocation logs in a KMS-encrypted bucket with a defined retention. On GCP, Data Access audit logs must be enabled for Vertex; on Azure, diagnostic settings send request logs to Log Analytics.' },
    { level: 'advanced', q: 'Design tenant isolation for a multi-tenant RAG SaaS on a managed platform.', a: 'Bridge model: a shared pool for small tenants, separate accounts for regulated ones. In the pool, tenant id comes only from the verified token; vectors carry tenant_id and Postgres RLS (or per-tenant namespaces) enforces it in the data layer; documents in S3 use per-tenant prefixes with scoped STS sessions using session tags; per-tenant KMS keys where contracts demand; model calls tagged per tenant for cost; per-tenant rate limits so one tenant cannot exhaust shared quota. CI runs a cross-tenant leak test on every change.' },
    { level: 'advanced', q: 'You enabled a cross-region inference profile and calls started failing with AccessDenied. Why?', a: 'The profile routes to foundation models in several regions, and IAM authorises against both the inference-profile ARN and the foundation-model ARN in the destination region. If the policy lists only one region\'s model ARN, or an SCP restricts `aws:RequestedRegion`, requests routed elsewhere are denied. Fix by allowing the profile ARN plus the model ARNs in all destination regions, after confirming that cross-region processing is acceptable for residency.' },
    { level: 'basic', q: 'What do customer-managed keys protect on an AI platform?', a: 'Data at rest that the platform stores for you: fine-tuned model artefacts, knowledge-base data, agent memory, batch inputs/outputs and invocation logs. You control and audit key use and can revoke it. They do not protect data in memory during inference, and revocation makes those resources unusable, so key deletion must be guarded.' },
    { level: 'intermediate', q: 'How do you develop locally if production only works through a private endpoint?', a: 'Separate dev and prod accounts. Developers use SSO roles in a sandbox account with a looser policy (no SourceVpce condition) and synthetic data; the prod role keeps the endpoint condition. Alternatively use a bastion or Client VPN into the VPC. The important thing is that prod credentials and data never need to be on a laptop.' },
    { level: 'advanced', q: 'Your security team asks whether turning on invocation logging makes the system more or less compliant.', a: 'Both. It improves auditability (you can show exactly what was sent and returned) but creates a new store of sensitive data subject to residency, retention, access control and deletion obligations. I would enable it with a CMK, a short retention aligned to policy, restricted IAM, and possibly redaction before logging, and document it in the data-handling record.' },
  ],
  quiz: [
    { q: 'Which ECS role should hold bedrock:InvokeModel?', options: ['Execution role', 'Task role', 'Service-linked role', 'Instance profile of the bastion'], answer: 1, explain: 'Application code uses the task role; the execution role is for pulling images and secrets.' },
    { q: 'Which condition key restricts a policy to requests arriving via your VPC endpoint?', options: ['aws:SourceIp', 'aws:SourceVpce', 'aws:PrincipalOrgID', 'aws:SecureTransport'], answer: 1, explain: 'aws:SourceVpce matches the endpoint id the request came through.' },
    { q: 'What does CloudTrail record for a Bedrock Converse call by default?', options: ['Full prompt and response', 'Principal, model id, time and source, but not content', 'Only billing totals', 'Nothing'], answer: 1, explain: 'Content requires model invocation logging, which you enable separately.' },
    { q: 'The safest place to enforce tenant filters in RAG is:', options: ['In the prompt', 'In the frontend', 'In the data layer (RLS, per-tenant index) using the verified token', 'In a post-processing regex'], answer: 2, explain: 'Data-layer enforcement prevents a single forgotten filter from leaking data.' },
    { q: 'Customer-managed keys primarily protect:', options: ['Data during GPU inference', 'Stored artefacts like custom models, knowledge bases and logs', 'Network traffic', 'Prompt injection'], answer: 1, explain: 'CMKs encrypt data at rest that the platform stores.' },
    { q: 'Azure equivalent of an AWS VPC interface endpoint:', options: ['Service tag', 'Private Endpoint', 'Front Door', 'API Management'], answer: 1, explain: 'Azure Private Endpoint gives the resource a private IP in your VNet.' },
  ],
  cheatsheet: [
    { k: 'AWS invoke actions', v: 'bedrock:InvokeModel + InvokeModelWithResponseStream (cover Converse/ConverseStream)' },
    { k: 'Azure role', v: 'Cognitive Services OpenAI User / Azure AI User; set disableLocalAuth' },
    { k: 'GCP role', v: 'roles/aiplatform.user on a dedicated service account' },
    { k: 'Scope by', v: 'model ARN · region · action · aws:SourceVpce' },
    { k: 'Private path', v: 'VPC endpoint com.amazonaws.<region>.bedrock-runtime · PSC · Private Endpoint' },
    { k: 'Prove private', v: 'private IPs from dig, no NAT route, vpcEndpointId in CloudTrail' },
    { k: 'Audit', v: 'CloudTrail / Cloud Audit Logs (enable Data Access) / Azure diagnostics' },
    { k: 'Content logs', v: 'Bedrock model invocation logging → S3/CloudWatch with KMS + retention' },
    { k: 'Tenancy', v: 'silo · pool (RLS, scoped STS) · bridge' },
    { k: 'RLS', v: 'ENABLE + FORCE ROW LEVEL SECURITY; SET LOCAL app.tenant_id per txn' },
    { k: 'CMK covers', v: 'custom models, KBs, agent data, batch I/O, logs (not in-memory inference)' },
  ],
  commonWrongAnswers: [
    { wrong: '"A private endpoint encrypts our prompts."', right: 'TLS already encrypts them; the endpoint removes the internet path and adds a policy choke point.' },
    { wrong: '"CloudTrail stores every prompt for audit."', right: 'CloudTrail stores call metadata; prompt/response content requires invocation logging.' },
    { wrong: '"We filter by tenant in the retrieval query, so we are isolated."', right: 'A single missed filter leaks data; enforce isolation in the data layer from the verified identity.' },
  ],
  topicNotes: {
    'Cloud identity instead of API keys':
      'Attach an identity to the workload (ECS task role, Lambda role, GKE Workload Identity, Azure managed identity) and let the SDK fetch short-lived credentials automatically. Grant that identity permission to invoke models and then disable key-based auth. Every call becomes attributable to a real principal.\n\n```python\nboto3.client("bedrock-runtime")  # no key: uses the attached role\n```',
    'Least privilege for model access':
      'Grant only invoke actions, on explicit model or inference-profile ARNs, in approved regions, through your endpoint (`aws:SourceVpce`). Deny unapproved models at the organisation level so teams cannot widen access. Cross-region profiles need ARNs in every destination region.',
    'Auditing who invoked what':
      'CloudTrail, Cloud Audit Logs (Data Access must be enabled) and Azure diagnostic logs record principal, model, time and source of each call. Content is captured only via invocation logging, which creates a sensitive dataset needing encryption and retention. Regulators ask "who accessed what, when"; this is how you answer.',
    'Private connectivity, no public egress':
      'Create an interface endpoint (PrivateLink, Private Service Connect, Private Endpoint) with private DNS so SDK hostnames resolve to private IPs, then remove internet routes from the app subnets. Verify with `dig` and with the endpoint id in audit logs. It costs hourly/per-GB endpoint fees and DNS complexity.',
    'Tenant isolation on shared infrastructure':
      'Choose silo (account per tenant), pool (shared, enforced by RLS, namespaces and scoped credentials) or bridge. Take tenant id only from the verified token and enforce it in the data layer, including vector search and managed knowledge-base filters. Add per-tenant quotas and cost tags, and a CI test that tries to read across tenants.',
    'Encryption & customer-managed keys':
      'Data is encrypted in transit and at rest by default; CMKs in KMS, Cloud KMS or Key Vault give you control and an audit trail over stored artefacts such as custom models, knowledge bases, agent memory and logs. They do not cover in-memory inference. Guard key deletion, since revoking a key disables everything it protects.',
  },
  videos: [],
  practice: {
    title: 'Pass a mock security review',
    steps: [
      'Create a dedicated role for your app with the least-privilege policy above, scoped to two models in one region.',
      'Create a bedrock-runtime VPC endpoint with private DNS and an endpoint policy; run the app from a subnet with no NAT.',
      'Call the model and confirm private IPs with dig and the vpcEndpointId in CloudTrail.',
      'Try the same credentials from outside the VPC and confirm AccessDenied.',
      'Add RLS to your vector table and write a test proving tenant A can never retrieve tenant B chunks.',
    ],
    stretch: ['Enable invocation logging to a KMS-encrypted bucket with a 30-day lifecycle rule and document who can read it.'],
  },
};
