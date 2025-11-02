<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Mobile App Layout</title>
    <!-- Include Quasar CSS -->
    <link href="https://cdn.jsdelivr.net/npm/quasar@2.10.2/dist/quasar.min.css" rel="stylesheet" />
    <!-- Include Material Icons -->
    <link
      href="https://fonts.googleapis.com/css?family=Roboto:100,300,400,500,700,900|Material+Icons"
      rel="stylesheet"
    />
    <style>
      body {
        margin: 0;
        padding: 0;
        font-family: sans-serif;
        background-color: #f5f5f5;
      }
      .q-layout {
        max-width: 600px;
        margin: 0 auto;
        box-shadow: 0 0 20px rgba(0, 0, 0, 0.1);
      }
      .q-drawer {
        background-color: #f8f9fa;
      }
      .q-item {
        border-bottom: 1px solid #e0e0e0;
      }
      .q-footer {
        background: linear-gradient(45deg, #1976d2, #2196f3);
      }
      .demo-content {
        padding: 20px;
        min-height: 300px;
      }
      .q-tab__icon {
        font-size: 24px;
      }
    </style>
  </head>
  <body>
    <!-- QUASAR APP CONTAINER -->
    <div id="q-app">
      <div class="q-layout">
        <!-- HEADER -->
        <header class="q-header q-layout__section--marginal" style="height: 98px">
          <div class="q-toolbar bg-primary text-white">
            <q-btn flat round dense icon="menu" class="q-mr-sm" @click="toggleLeftDrawer"></q-btn>
            <q-toolbar-title>
              <q-avatar>
                <img src="https://cdn.quasar.dev/logo-v2/svg/logo-mono-white.svg" alt="Logo" />
              </q-avatar>
              My Mobile App
            </q-toolbar-title>
            <q-btn flat round dense icon="notifications"></q-btn>
          </div>

          <!-- NAVIGATION TABS -->
          <div class="q-tabs bg-primary">
            <q-tab
              v-for="(tab, index) in tabs"
              :key="index"
              :icon="tab.icon"
              :label="tab.label"
              :class="{ 'q-tab--active': activeTab === index }"
              @click="activateTab(index)"
            ></q-tab>
          </div>
        </header>

        <!-- LEFT DRAWER -->
        <div
          class="q-drawer"
          :class="{ 'q-drawer--on-top': leftDrawerOpen }"
          style="width: 250px; top: 98px; bottom: 50px"
          v-show="leftDrawerOpen"
        >
          <div class="q-list q-drawer__content">
            <div
              class="q-item q-item-type row items-center"
              style="background-color: #e3f2fd; min-height: 100px"
            >
              <q-avatar size="72px" class="q-mb-sm">
                <img src="https://cdn.quasar.dev/img/avatar.png" alt="Avatar" />
              </q-avatar>
              <div class="column items-center">
                <div class="text-weight-bold">John Doe</div>
                <div class="text-caption">Administrator</div>
              </div>
            </div>
            <q-item clickable v-ripple>
              <q-item-section avatar>
                <q-icon name="account_circle"></q-icon>
              </q-item-section>
              <q-item-section>Profile</q-item-section>
            </q-item>
            <q-item clickable v-ripple>
              <q-item-section avatar>
                <q-icon name="settings"></q-icon>
              </q-item-section>
              <q-item-section>Settings</q-item-section>
            </q-item>
            <q-item clickable v-ripple>
              <q-item-section avatar>
                <q-icon name="help"></q-icon>
              </q-item-section>
              <q-item-section>Help & Support</q-item-section>
            </q-item>
            <q-item clickable v-ripple>
              <q-item-section avatar>
                <q-icon name="logout"></q-icon>
              </q-item-section>
              <q-item-section>Logout</q-item-section>
            </q-item>
          </div>
        </div>

        <!-- RIGHT DRAWER -->
        <div
          class="q-drawer q-drawer--right"
          :class="{ 'q-drawer--on-top': rightDrawerOpen }"
          style="width: 280px; top: 98px; bottom: 50px"
          v-show="rightDrawerOpen"
        >
          <div class="q-list q-drawer__content">
            <div class="q-pa-md">
              <div class="text-h6">Notifications</div>
              <q-separator class="q-my-md"></q-separator>

              <q-item>
                <q-item-section avatar>
                  <q-icon name="info" color="primary"></q-icon>
                </q-item-section>
                <q-item-section>
                  <q-item-label>System update completed</q-item-label>
                  <q-item-label caption>10 minutes ago</q-item-label>
                </q-item-section>
              </q-item>

              <q-item>
                <q-item-section avatar>
                  <q-icon name="warning" color="orange"></q-icon>
                </q-item-section>
                <q-item-section>
                  <q-item-label>High memory usage</q-item-label>
                  <q-item-label caption>45 minutes ago</q-item-label>
                </q-item-section>
              </q-item>

              <q-item>
                <q-item-section avatar>
                  <q-icon name="check_circle" color="green"></q-icon>
                </q-item-section>
                <q-item-section>
                  <q-item-label>New user registered</q-item-label>
                  <q-item-label caption>1 hour ago</q-item-label>
                </q-item-section>
              </q-item>
            </div>
          </div>
        </div>

        <!-- PAGE CONTENT -->
        <main class="q-page-container">
          <div class="q-page">
            <div class="demo-content">
              <div v-if="activeTab === 0">
                <h4>Home</h4>
                <p>Welcome to the home screen. Here you can see an overview of your app.</p>
                <q-card flat bordered class="q-mt-md">
                  <q-card-section>
                    <div class="text-h6">Dashboard</div>
                  </q-card-section>
                  <q-card-section>
                    <div class="row">
                      <div class="col-6 q-pa-sm">
                        <q-card class="bg-blue-1">
                          <q-card-section class="text-center">
                            <q-icon name="people" size="lg"></q-icon>
                            <div class="text-h6">125</div>
                            <div class="text-caption">Users</div>
                          </q-card-section>
                        </q-card>
                      </div>
                      <div class="col-6 q-pa-sm">
                        <q-card class="bg-green-1">
                          <q-card-section class="text-center">
                            <q-icon name="event" size="lg"></q-icon>
                            <div class="text-h6">42</div>
                            <div class="text-caption">Events</div>
                          </q-card-section>
                        </q-card>
                      </div>
                    </div>
                  </q-card-section>
                </q-card>
              </div>

              <div v-if="activeTab === 1">
                <h4>Distribusi</h4>
                <p>Distribution management section.</p>
                <q-list bordered>
                  <q-item>
                    <q-item-section>
                      <q-item-label>Distribution Point A</q-item-label>
                      <q-item-label caption>Updated 2 hours ago</q-item-label>
                    </q-item-section>
                  </q-item>
                  <q-item>
                    <q-item-section>
                      <q-item-label>Distribution Point B</q-item-label>
                      <q-item-label caption>Updated yesterday</q-item-label>
                    </q-item-section>
                  </q-item>
                </q-list>
              </div>

              <div v-if="activeTab === 2">
                <h4>Kegiatan</h4>
                <p>Activities and tasks management.</p>
                <q-card flat bordered class="q-mt-md">
                  <q-card-section>
                    <div class="q-gutter-md">
                      <q-btn color="primary" icon="add" label="New Activity"></q-btn>
                      <q-btn color="secondary" icon="list" label="View All"></q-btn>
                    </div>
                  </q-card-section>
                </q-card>
              </div>

              <div v-if="activeTab === 3">
                <h4>Kejadian</h4>
                <p>Incidents and events tracking.</p>
                <q-timeline color="secondary" class="q-mt-md">
                  <q-timeline-entry heading>Today</q-timeline-entry>
                  <q-timeline-entry
                    title="Event 1"
                    subtitle="2:30 PM"
                    side="left"
                  ></q-timeline-entry>
                  <q-timeline-entry
                    title="Event 2"
                    subtitle="4:15 PM"
                    side="right"
                  ></q-timeline-entry>
                  <q-timeline-entry heading>Yesterday</q-timeline-entry>
                  <q-timeline-entry
                    title="Event 3"
                    subtitle="9:30 AM"
                    side="left"
                  ></q-timeline-entry>
                </q-timeline>
              </div>

              <div v-if="activeTab === 4">
                <h4>Periodik</h4>
                <p>Periodic reports and analytics.</p>
                <q-card flat bordered class="q-mt-md">
                  <q-card-section>
                    <div class="text-h6">Monthly Report</div>
                  </q-card-section>
                  <q-card-section>
                    <q-linear-progress size="25px" :value="0.7" color="primary" class="q-mt-sm">
                      <div class="absolute-full flex flex-center">
                        <q-badge color="white" text-color="primary" label="70%"></q-badge>
                      </div>
                    </q-linear-progress>
                  </q-card-section>
                </q-card>
              </div>

              <div v-if="activeTab === 5">
                <h4>Lainnya</h4>
                <p>Additional options and settings.</p>
                <div class="q-pa-md">
                  <div class="q-gutter-md">
                    <q-btn
                      color="purple"
                      icon="email"
                      label="Contact Us"
                      class="full-width"
                    ></q-btn>
                    <q-btn color="orange" icon="help" label="FAQ" class="full-width"></q-btn>
                    <q-btn
                      color="red"
                      icon="feedback"
                      label="Send Feedback"
                      class="full-width"
                    ></q-btn>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>

        <!-- FOOTER -->
        <footer class="q-footer q-layout__section--marginal">
          <div class="q-toolbar">
            <div class="q-toolbar__title text-white text-center" style="font-size: 0.8rem">
              &copy; 2023 My Mobile App. All rights reserved.
            </div>
            <q-btn flat round dense icon="menu" @click="toggleRightDrawer"></q-btn>
          </div>
        </footer>
      </div>
    </div>

    <!-- Include Vue and Quasar JS -->
    <script src="https://cdn.jsdelivr.net/npm/vue@3/dist/vue.global.prod.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/quasar@2.10.2/dist/quasar.umd.min.js"></script>

    <script>
      const { createApp, ref } = Vue

      createApp({
        setup() {
          const leftDrawerOpen = ref(false)
          const rightDrawerOpen = ref(false)
          const activeTab = ref(0)

          const tabs = [
            { icon: 'home', label: 'Home' },
            { icon: 'local_shipping', label: 'Distribusi' },
            { icon: 'event', label: 'Kegiatan' },
            { icon: 'warning', label: 'Kejadian' },
            { icon: 'bar_chart', label: 'Periodik' },
            { icon: 'more_horiz', label: 'Lainnya' },
          ]

          function toggleLeftDrawer() {
            leftDrawerOpen.value = !leftDrawerOpen.value
            // Close right drawer if open
            if (rightDrawerOpen.value) rightDrawerOpen.value = false
          }

          function toggleRightDrawer() {
            rightDrawerOpen.value = !rightDrawerOpen.value
            // Close left drawer if open
            if (leftDrawerOpen.value) leftDrawerOpen.value = false
          }

          function activateTab(index) {
            activeTab.value = index
          }

          return {
            leftDrawerOpen,
            rightDrawerOpen,
            activeTab,
            tabs,
            toggleLeftDrawer,
            toggleRightDrawer,
            activateTab,
          }
        },
      })
        .use(Quasar)
        .mount('#q-app')
    </script>
  </body>
</html>
