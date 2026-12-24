<script setup lang="ts">
const route = useRoute(),
  page = computed(() => route.path.split("/")[1] || "overview");
const sections = [
  "overview",
  "accounts",
  "approvals",
  "publications",
  "activity",
  "settings",
  "admin",
];
const data = ref<any>(),
  error = ref(""),
  busy = ref(false),
  email = ref(""),
  password = ref(""),
  invite = ref(""),
  consent = ref<any>(),
  sessions = ref<any[]>([]);
const filter = ref(""),
  status = ref(""),
  date = ref("");
const join = route.hash.slice(1),
  previews = ref<Record<string, boolean>>({});
const panel = (op: string, id?: string, value?: string) =>
  $fetch<any>("/api/panel", {
    method: "POST",
    body: { op, id, value, email: email.value || undefined },
  });
async function load() {
  if (page.value === "login") return;
  data.value = await panel("load");
  if (page.value === "authorize") consent.value = await authorize(false);
  if (page.value === "settings")
    sessions.value = await $fetch<any[]>("/api/auth/list-sessions");
}
function authorize(allow: boolean) {
  return $fetch<any>("/api/oauth/consent", {
    method: "POST",
    body: { request: route.query, allow },
  });
}
async function run(fn: () => Promise<unknown>) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await fn();
  } catch (e: any) {
    if (e.status === 401 && page.value !== "login")
      await navigateTo({ path: "/login", query: { next: route.fullPath } });
    else
      error.value =
        "Request failed. Check your credentials, access and the current operation status.";
  } finally {
    busy.value = false;
  }
}
function login() {
  return run(async () => {
    if (join) await panel("join", join, password.value);
    await $fetch("/api/auth/sign-in/email", {
      method: "POST",
      body: { email: email.value, password: password.value },
    });
    const next = String(route.query.next || "");
    location.assign(/^\/(authorize\?|approvals\/)/.test(next) ? next : "/");
  });
}
function act(op: string, id?: string, value?: string) {
  return run(async () => {
    const result = await panel(op, id, value);
    if (op === "connect") location.assign(result.url);
    else if (op === "invite") invite.value = result.url;
    else if (op === "disconnect")
      await navigateTo("/approvals/" + result.action_id);
    await load();
  });
}
function logout() {
  return run(async () => {
    await $fetch("/api/auth/sign-out", { method: "POST", body: {} });
    location.assign("/login");
  });
}
function revoke(token: string) {
  return run(async () => {
    await $fetch("/api/auth/revoke-session", {
      method: "POST",
      body: { token },
    });
    await load();
  });
}
function allow() {
  return run(async () => location.assign((await authorize(true)).location));
}
const pending = computed(() =>
  data.value.actions.filter((a: any) => a.status === "PENDING_APPROVAL"),
);
const publications = ["prepare_photo", "prepare_reel", "prepare_carousel"];
const matches = (a: any) =>
  (!filter.value || a.account === filter.value) &&
  (!date.value || (a.created || a.at).startsWith(date.value));
const rows = computed(() =>
  data.value.actions
    .filter((a: any) => {
      if (page.value === "approvals")
        return route.path.split("/")[2]
          ? a.id === route.path.split("/")[2]
          : a.status === "PENDING_APPROVAL";
      if (page.value === "publications")
        return publications.includes(a.operation);
      if (page.value === "overview")
        return (
          publications.includes(a.operation) ||
          ["FAILED", "UNKNOWN"].includes(a.status)
        );
      return matches(a) && (!status.value || a.status === status.value);
    })
    .slice(0, page.value === "overview" ? 8 : 200),
);
function media(p: any) {
  return (
    p.items ||
    (p.image_url
      ? [{ url: p.image_url, type: "IMAGE" }]
      : p.video_url
        ? [{ url: p.video_url, type: "VIDEO" }]
        : [])
  );
}
function showTime(s: string) {
  return s ? new Date(s).toLocaleString() : "Unavailable";
}
watch(
  () => route.fullPath,
  () => {
    filter.value = status.value = date.value = "";
    void run(load);
  },
);
onMounted(() => run(load));
</script>
<template>
  <main>
    <header>
      <strong><span>◎</span> Instagram MCP</strong>
      <div>
        <UColorModeButton /><UButton v-if="data" variant="ghost" @click="logout"
          >Sign out</UButton
        >
      </div>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <form v-if="page === 'login'" @submit.prevent="login">
      <small>PRIVATE WORKSPACE</small>
      <h1>{{ join ? "Accept invitation" : "Sign in" }}</h1>
      <label
        >Email<input v-model="email" type="email" autocomplete="email" required
      ></label>
      <label
        >Password<input
          v-model="password"
          type="password"
          minlength="12"
          required
      ></label>
      <UButton type="submit" :loading="busy">{{
        join ? "Create account" : "Sign in"
      }}</UButton>
    </form>
    <template v-else-if="data">
      <nav>
        <NuxtLink
          v-for="s in sections.filter((x) => x !== 'admin' || data.user.admin)"
          :key="s"
          :class="{ active: s === page }"
          :to="s === 'overview' ? '/' : '/' + s"
          >{{ s }}</NuxtLink
        >
      </nav>
      <section>
        <h1>{{ page }}</h1>
        <UButton variant="outline" :loading="busy" @click="run(load)"
          >Refresh</UButton
        >
      </section>
      <article v-if="consent && page === 'authorize'">
        <h2>Allow {{ consent.name }}?</h2>
        <p>{{ consent.redirect }}</p>
        <p>{{ consent.requested.join(" · ") }}</p>
        <UButton @click="allow">Allow for one hour</UButton>
        <NuxtLink to="/">Deny</NuxtLink>
      </article>
      <div v-if="page === 'overview'" class="gridbox">
        <NuxtLink to="/accounts"
          ><small>CONNECTED ACCOUNTS</small
          ><b>{{
            data.accounts.filter((a: any) => a.status === "CONNECTED").length
          }}</b></NuxtLink
        >
        <NuxtLink to="/approvals"
          ><small>AWAITING REVIEW</small><b>{{ pending.length }}</b></NuxtLink
        >
      </div>
      <template v-if="['overview', 'accounts'].includes(page)">
        <section>
          <h2>Instagram accounts</h2>
          <UButton v-if="data.instagramEnabled" @click="act('connect')">Connect Instagram</UButton>
        </section>
        <p v-if="!data.instagramEnabled">Instagram is disabled. Set INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET in .env and recreate the app and worker.</p>
        <p v-else-if="!data.accounts.length">
          Connect a Business or Creator account to get started.
        </p>
        <article v-for="a in data.accounts" :key="a.id">
          <section>
            <h2>@{{ a.username }} · {{ a.alias || a.type }}</h2>
            <UBadge variant="subtle">{{ a.status }}</UBadge>
          </section>
          <p
            v-if="
              a.status === 'CONNECTED' &&
              Date.parse(a.expires) - Date.now() < 604800000
            "
          >
            Reconnect soon · {{ showTime(a.expires) }}
          </p>
          <template v-if="page === 'accounts'"
            ><p>{{ a.permissions?.join(", ") }}</p>
            <input v-model="a.alias" placeholder="Account alias" ><UButton
              @click="act('alias', a.id, a.alias || '')"
              >Save alias</UButton
            >
            <UButton v-if="data.instagramEnabled" variant="outline" @click="act('connect')"
              >Reconnect</UButton
            >
            <UButton
              color="error"
              variant="ghost"
              @click="act('disconnect', a.id)"
              >Disconnect</UButton
            ></template
          >
        </article></template
      >
      <section v-if="page === 'activity'">
        <select v-model="filter">
          <option value="">All accounts</option>
          <option v-for="a in data.accounts" :key="a.id" :value="a.id">
            {{ a.username }}
          </option></select
        ><input v-model="date" type="date" aria-label="UTC date" ><input
          v-model="status"
          placeholder="Status"
          @change="status = status.toUpperCase()"
        >
      </section>
      <template
        v-if="
          ['overview', 'activity', 'approvals', 'publications'].includes(page)
        "
      >
        <h2 v-if="page === 'overview'">Recent publications and errors</h2>
        <p v-if="!rows.length">No matching operations.</p>
        <article v-for="a in rows" :key="a.id">
          <section>
            <h2>@{{ a.username }} · {{ a.operation.replaceAll("_", " ") }}</h2>
            <UBadge variant="subtle">{{ a.status }}</UBadge>
          </section>
          <p>{{ showTime(a.created) }} · {{ a.id }}</p>
          <p v-if="a.error" role="alert">{{ a.error }}</p>
          <a
            v-if="a.result?.permalink"
            :href="a.result.permalink"
            rel="noreferrer"
            >View on Instagram ↗</a
          >
          <template v-if="page === 'approvals'">
            <pre>{{ JSON.stringify(a.payload, null, 2) }}</pre>
            <details v-for="(item, i) in media(a.payload)" :key="i">
              <summary>
                Load remote preview {{ Number(i) + 1 }} (shares your IP with the
                host)
              </summary>
              <button @click="previews[item.url] = true">Load</button
              ><template v-if="previews[item.url]"
                ><img
                  v-if="item.type === 'IMAGE'"
                  :src="item.url"
                  alt="Photo preview"
                  referrerpolicy="no-referrer" ><video
                  v-else
                  controls
                  :src="item.url"
              /></template>
            </details>
            <template v-if="a.status === 'PENDING_APPROVAL'"
              ><p>Expires {{ showTime(a.expires) }}</p>
              <UButton :disabled="busy" @click="act('approve', a.id)"
                >Approve</UButton
              >
              <UButton
                color="error"
                variant="outline"
                @click="act('reject', a.id)"
                >Reject</UButton
              ></template
            >
          </template>
          <details v-else>
            <summary>History</summary>
            <p v-for="ev in a.events" :key="ev.status">
              {{ showTime(ev.at) }} · {{ ev.status }}
            </p>
          </details>
        </article></template
      >
      <template v-if="page === 'activity' && !status"
        ><h2>Tool calls</h2>
        <p v-for="l in data.logs.filter(matches)" :key="l.at">
          {{ showTime(l.at) }} · {{ l.tool }} · {{ l.account }}
        </p></template
      >
      <template v-if="page === 'settings'"
        ><h2>{{ data.user.email }}</h2>
        <p>
          Choose Streamable HTTP and OAuth with PKCE in your MCP client. Use
          this endpoint
        </p>
        <code>{{ data.endpoint }}</code>
        <h2>Connected clients</h2>
        <article v-for="c in data.clients" :key="c.client">
          {{ c.name }} · {{ c.redirect }} · {{ c.scopes.join(", ") }}
          <UButton @click="act('revoke', c.client)">Revoke</UButton>
        </article>
        <h2>Sessions</h2>
        <article v-for="s in sessions" :key="s.id">
          {{ s.userAgent }} · {{ showTime(s.createdAt) }}
          <UButton @click="revoke(s.token)">End session</UButton>
        </article></template
      >
      <template v-if="page === 'admin' && data.user.admin"
        ><p>
          Worker heartbeat {{ showTime(data.health.heartbeat) }} ·
          {{ data.health.queued }} queued
        </p>
        <input
          v-model="email"
          type="email"
          placeholder="Invite by email"
        ><UButton @click="act('invite')">Create invitation</UButton>
        <p>{{ invite }}</p>
        <article v-for="u in data.users" :key="u.owner">
          {{ u.email }}
          <UButton
            v-if="!u.admin"
            @click="act(u.blocked ? 'unblock' : 'block', u.owner)"
            >{{ u.blocked ? "Unblock" : "Block" }}</UButton
          >
        </article></template
      >
    </template>
  </main>
</template>
