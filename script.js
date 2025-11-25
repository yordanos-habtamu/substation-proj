

// Firebase configuration is assumed to be initialized elsewhere
// Database References
const dbRef = firebase.database().ref("Substation")
const database = firebase.database()

// Chart Instances
let barChart = null
let doughnutChart = null

// Show Error Message in UI
function showError(containerId, message) {
  const container = document.getElementById(containerId)
  if (container) {
    container.innerHTML = `<p style="text-align: center; padding: 1rem; color: #dc3545;">${message}</p>`
  } else {
    console.warn(`Container ${containerId} not found`)
  }
}

// Real-time Data Update for Substation
try {
  dbRef.on(
    "value",
    (snapshot) => {
      const data = snapshot.val()
      console.log("Real-time data received:", data)
      if (data) {
        const voltageEl = document.getElementById("voltage")
        const currentEl = document.getElementById("current")
        const powerEl = document.getElementById("power")
        if (voltageEl && currentEl && powerEl) {
          voltageEl.innerText = data.Voltage + " V"
          currentEl.innerText = data.Current + " A"
          powerEl.innerText = data.Power + " W"
        } else {
          console.warn("DOM elements for real-time data not found")
        }
      } else {
        console.warn("No real-time data received")
      }
    },
    (error) => {
      console.error("Real-time listener error:", error)
      showError("screen1", "Failed to load real-time data. Check database permissions.")
    },
  )
} catch (error) {
  console.error("Error setting up real-time listener:", error)
  showError("screen1", "Error loading real-time data. Check console.")
}

// Variables
let allLogs = []
let filteredLogs = []
let currentPage = 1
const logsPerTable = 4
const tablesPerPage = 2
let deletedLogs = null
let undoTimeout = null
let filtersApplied = false
let activeFilters = {
  day: "all",
  startDate: "",
  endDate: "",
  timeStart: "",
  timeEnd: "",
  voltageMin: undefined,
  voltageMax: undefined,
  sort: "newest",
}

// Settings variables
let dataUpdateInterval = 3000 // Default: 3 seconds
const voltageMin = 200
const voltageMax = 240
const currentMin = 5
const currentMax = 15
let updateIntervalId = null

// Theme Toggle
function toggleTheme() {
  console.log("Toggling theme")
  const body = document.body
  const currentTheme = body.getAttribute("data-theme")
  if (currentTheme === "dark") {
    body.removeAttribute("data-theme")
    localStorage.setItem("theme", "light")
  } else {
    body.setAttribute("data-theme", "dark")
    localStorage.setItem("theme", "dark")
  }
  if (barChart) barChart.update()
  if (doughnutChart) doughnutChart.update()
}
if (localStorage.getItem("theme") === "dark") {
  document.body.setAttribute("data-theme", "dark")
  console.log("Applied dark theme from localStorage")
}

// Navigation Toggle for Mobile
function toggleNav() {
  console.log("Toggling mobile nav")
  const nav = document.querySelector(".navbar-nav")
  if (nav) nav.classList.toggle("active")
}

// Dropdown Handling
function toggleDropdown(filter, buttonElement) {
  console.log(`Toggling dropdown: ${filter}`)
  const dropdown = document.getElementById(`dropdown-${filter}`)
  const isActive = dropdown.classList.contains("active")
  document.querySelectorAll(".filter-dropdown").forEach((d) => d.classList.remove("active"))
  document.querySelectorAll(".filter-button").forEach((b) => b.classList.remove("active"))
  if (!isActive) {
    dropdown.classList.add("active")
    buttonElement.classList.add("active")
    const rect = buttonElement.getBoundingClientRect()
    const containerRect = document.querySelector(".filter-section").getBoundingClientRect()
    dropdown.style.top = `${rect.bottom - containerRect.top}px`
    dropdown.style.left = `${rect.left - containerRect.left}px`
  }
}

// Close Dropdowns on Outside Click
document.addEventListener("click", (e) => {
  if (!e.target.closest(".filter-button") && !e.target.closest(".filter-dropdown")) {
    document.querySelectorAll(".filter-dropdown").forEach((d) => d.classList.remove("active"))
    document.querySelectorAll(".filter-button").forEach((b) => b.classList.remove("active"))
  }
  if (!e.target.closest(".navbar") && !e.target.closest(".hamburger")) {
    const nav = document.querySelector(".navbar-nav")
    if (nav) nav.classList.remove("active")
  }
})

// Filter Updates
function setDayFilter(day) {
  console.log(`Setting day filter: ${day}`)
  activeFilters.day = day
  const label = document.getElementById("day-label")
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  label.textContent = `Day: ${day === "all" ? "All" : days[Number.parseInt(day)]}`
  document.querySelectorAll("#dropdown-day button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.value === day)
  })
  updateFilters()
  toggleDropdown("day", document.querySelector('.filter-button[data-filter="day"]'))
}

function updateStartDate() {
  activeFilters.startDate = document.getElementById("logs-start-date").value
  const label = document.getElementById("startDate-label")
  label.textContent = `Start: ${activeFilters.startDate ? formatDateForDisplay(activeFilters.startDate) : "None"}`
  updateFilters()
}

function clearStartDate() {
  activeFilters.startDate = ""
  document.getElementById("logs-start-date").value = ""
  document.getElementById("startDate-label").textContent = "Start: None"
  updateFilters()
  toggleDropdown("startDate", document.querySelector('.filter-button[data-filter="startDate"]'))
}

function updateEndDate() {
  activeFilters.endDate = document.getElementById("logs-end-date").value
  const label = document.getElementById("endDate-label")
  label.textContent = `End: ${activeFilters.endDate ? formatDateForDisplay(activeFilters.endDate) : "None"}`
  updateFilters()
}

function clearEndDate() {
  activeFilters.endDate = ""
  document.getElementById("logs-end-date").value = ""
  document.getElementById("endDate-label").textContent = "End: None"
  updateFilters()
  toggleDropdown("endDate", document.querySelector('.filter-button[data-filter="endDate"]'))
}

function updateTimeRange() {
  activeFilters.timeStart = document.getElementById("logs-time-start").value
  activeFilters.timeEnd = document.getElementById("logs-time-end").value
  const label = document.getElementById("timeRange-label")
  const display =
    activeFilters.timeStart || activeFilters.timeEnd
      ? `${activeFilters.timeStart || "00:00"}–${activeFilters.timeEnd || "23:59"}`
      : "None"
  label.textContent = `Time: ${display}`
  updateFilters()
}

function clearTimeRange() {
  activeFilters.timeStart = ""
  activeFilters.timeEnd = ""
  document.getElementById("logs-time-start").value = ""
  document.getElementById("logs-time-end").value = ""
  document.getElementById("timeRange-label").textContent = "Time: None"
  updateFilters()
  toggleDropdown("timeRange", document.querySelector('.filter-button[data-filter="timeRange"]'))
}

function updateVoltage() {
  activeFilters.voltageMin = document.getElementById("logs-voltage-min").valueAsNumber || undefined
  activeFilters.voltageMax = document.getElementById("logs-voltage-max").valueAsNumber || undefined
  const label = document.getElementById("voltage-label")
  let display = "None"
  if (activeFilters.voltageMin && activeFilters.voltageMax) {
    display = `${activeFilters.voltageMin}–${activeFilters.voltageMax}`
  } else if (activeFilters.voltageMin) {
    display = `≥${activeFilters.voltageMin}`
  } else if (activeFilters.voltageMax) {
    display = `≤${activeFilters.voltageMax}`
  }
  label.textContent = `V: ${display}`
  updateFilters()
}

function clearVoltage() {
  activeFilters.voltageMin = undefined
  activeFilters.voltageMax = undefined
  document.getElementById("logs-voltage-min").value = ""
  document.getElementById("logs-voltage-max").value = ""
  document.getElementById("voltage-label").textContent = "V: None"
  updateFilters()
  toggleDropdown("voltage", document.querySelector('.filter-button[data-filter="voltage"]'))
}

// Fix the setSort function to properly handle the sort filter
function setSort(sort) {
  console.log(`Setting sort: ${sort}`)
  activeFilters.sort = sort
  const label = document.getElementById("sort-label")
  const labels = {
    newest: "Newest",
    oldest: "Oldest",
    "voltage-desc": "V High",
    "voltage-asc": "V Low",
  }
  label.textContent = `Sort: ${labels[sort]}`
  document.querySelectorAll("#dropdown-sort button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.value === sort)
  })
  updateFilters()
  toggleDropdown("sort", document.querySelector('.filter-button[data-filter="sort"]'))
}

// Update Filters
function updateFilters() {
  updateFilterTags()
}

// Update Filter Tags
function updateFilterTags() {
  console.log("Updating filter tags")
  const tagsDiv = document.getElementById("logs-filter-tags")
  if (!tagsDiv) {
    console.warn("logs-filter-tags element not found")
    return
  }
  tagsDiv.innerHTML = ""
  const filters = activeFilters
  if (filters.day !== "all") {
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    addTag(tagsDiv, `Day: ${days[filters.day]}`, "day", () => {
      activeFilters.day = "all"
      document.getElementById("day-label").textContent = "Day: All"
      document.querySelectorAll("#dropdown-day button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.value === "all")
      })
      updateFilters()
      applyFilters()
    })
  }
  if (filters.startDate) {
    addTag(tagsDiv, `Start: ${formatDateForDisplay(filters.startDate)}`, "startDate", () => {
      activeFilters.startDate = ""
      document.getElementById("logs-start-date").value = ""
      document.getElementById("startDate-label").textContent = "Start: None"
      updateFilters()
      applyFilters()
    })
  }
  if (filters.endDate) {
    addTag(tagsDiv, `End: ${formatDateForDisplay(filters.endDate)}`, "endDate", () => {
      activeFilters.endDate = ""
      document.getElementById("logs-end-date").value = ""
      document.getElementById("endDate-label").textContent = "End: None"
      updateFilters()
      applyFilters()
    })
  }
  if (filters.timeStart) {
    addTag(tagsDiv, `Time ≥ ${filters.timeStart}`, "timeStart", () => {
      activeFilters.timeStart = ""
      document.getElementById("logs-time-start").value = ""
      updateTimeRange()
      applyFilters()
    })
  }
  if (filters.timeEnd) {
    addTag(tagsDiv, `Time ≤ ${filters.timeEnd}`, "timeEnd", () => {
      activeFilters.timeEnd = ""
      document.getElementById("logs-time-end").value = ""
      updateTimeRange()
      applyFilters()
    })
  }
  if (filters.voltageMin) {
    addTag(tagsDiv, `V ≥ ${filters.voltageMin}`, "voltageMin", () => {
      activeFilters.voltageMin = undefined
      document.getElementById("logs-voltage-min").value = ""
      updateVoltage()
      applyFilters()
    })
  }
  if (filters.voltageMax) {
    addTag(tagsDiv, `V ≤ ${filters.voltageMax}`, "voltageMax", () => {
      activeFilters.voltageMax = undefined
      document.getElementById("logs-voltage-max").value = ""
      updateVoltage()
      applyFilters()
    })
  }
  if (filters.sort !== "newest") {
    const labels = {
      oldest: "Oldest",
      "voltage-desc": "V High",
      "voltage-asc": "V Low",
    }
    addTag(tagsDiv, `Sort: ${labels[filters.sort]}`, "sort", () => {
      activeFilters.sort = "newest"
      document.getElementById("sort-label").textContent = "Sort: Newest"
      document.querySelectorAll("#dropdown-sort button").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.value === "newest")
      })
      updateFilters()
      applyFilters()
    })
  }
}

// Fix the addTag function to properly handle the JavaScript code for the remove action
function addTag(container, text, id, onRemove) {
  const tag = document.createElement("div")
  tag.className = "filter-tag"
  tag.id = id

  // Create a separate span for the text content
  const textSpan = document.createElement("span")
  textSpan.textContent = text
  tag.appendChild(textSpan)

  // Create a separate span for the remove button with a proper event listener
  const removeSpan = document.createElement("span")
  removeSpan.className = "remove"
  removeSpan.textContent = "×"
  removeSpan.addEventListener("click", () => {
    document.getElementById(id)?.remove()
    onRemove()
  })
  tag.appendChild(removeSpan)

  container.appendChild(tag)
}

// Format Date for Display
function formatDateForDisplay(dateStr) {
  const date = new Date(dateStr)
  return `${date.getDate().toString().padStart(2, "0")}-${(date.getMonth() + 1).toString().padStart(2, "0")}-${date.getFullYear()}`
}

// Apply Filters
function applyFilters() {
  console.log("Applying filters with:", activeFilters)
  try {
    if (!Object.values(activeFilters).some((val) => val && val !== "all")) {
      showError("filter-feedback", "Please select at least one filter.")
      filteredLogs = []
      filtersApplied = false
      document.getElementById("filtered-logs-container").style.display = "none"
      document.getElementById("filtered-pagination-controls").style.display = "none"
      return
    }
    if (
      activeFilters.startDate &&
      activeFilters.endDate &&
      new Date(activeFilters.startDate) > new Date(activeFilters.endDate)
    ) {
      showError("filter-feedback", "Start date cannot be after end date.")
      filteredLogs = []
      filtersApplied = false
      document.getElementById("filtered-logs-container").style.display = "none"
      document.getElementById("filtered-pagination-controls").style.display = "none"
      return
    }

    filteredLogs = filterLogs(allLogs.slice(4), activeFilters)
    filtersApplied = true
    currentPage = 1
    document.getElementById("filtered-logs-container").style.display = "block"
    document.getElementById("filtered-pagination-controls").style.display = "flex"
    displayLogsPage(currentPage, filteredLogs, "filtered-logs-container", "filtered-pagination-controls")
    renderCharts(filteredLogs)
    showError(
      "filter-feedback",
      filteredLogs.length
        ? `${filteredLogs.length} log${filteredLogs.length === 1 ? "" : "s"} found`
        : "No logs match the filters.",
    )
  } catch (error) {
    console.error("Error applying filters:", error)
    showError("screen3", "Error applying filters. Check console.")
  }
}

// Clear Filters
function clearFilters() {
  console.log("Clearing filters")
  activeFilters = {
    day: "all",
    startDate: "",
    endDate: "",
    timeStart: "",
    timeEnd: "",
    voltageMin: undefined,
    voltageMax: undefined,
    sort: "newest",
  }
  document.getElementById("day-label").textContent = "Day: All"
  document.getElementById("startDate-label").textContent = "Start: None"
  document.getElementById("endDate-label").textContent = "End: None"
  document.getElementById("timeRange-label").textContent = "Time: None"
  document.getElementById("voltage-label").textContent = "V: None"
  document.getElementById("sort-label").textContent = "Sort: Newest"
  document.getElementById("logs-start-date").value = ""
  document.getElementById("logs-end-date").value = ""
  document.getElementById("logs-time-start").value = ""
  document.getElementById("logs-time-end").value = ""
  document.getElementById("logs-voltage-min").value = ""
  document.getElementById("logs-voltage-max").value = ""
  document.querySelectorAll("#dropdown-day button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.value === "all")
  })
  document.querySelectorAll("#dropdown-sort button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.value === "newest")
  })
  filteredLogs = []
  filtersApplied = false
  updateFilters()
  currentPage = 1
  document.getElementById("filtered-logs-container").style.display = "none"
  document.getElementById("filtered-pagination-controls").style.display = "none"
  showError("filter-feedback", "")
}

// Filter Logs
function filterLogs(logs, filters) {
  console.log("Filtering logs:", logs.length, "with filters:", filters)
  const filtered = logs.filter((log) => {
    const logDate = parseTimestamp(log.timestamp)
    let match = true

    if (filters.day !== "all") {
      match = match && logDate.getDay().toString() === filters.day
    }
    if (filters.startDate) {
      const start = new Date(filters.startDate)
      match = match && logDate >= start
    }
    if (filters.endDate) {
      const end = new Date(filters.endDate)
      end.setHours(23, 59, 59)
      match = match && logDate <= end
    }
    if (filters.timeStart || filters.timeEnd) {
      const logHour = logDate.getHours()
      const logMinute = logDate.getMinutes()
      const logTime = logHour * 60 + logMinute
      const startTime = filters.timeStart ? parseTime(filters.timeStart) : 0
      const endTime = filters.timeEnd ? parseTime(filters.timeEnd) : 24 * 60 - 1
      match = match && logTime >= startTime && logTime <= endTime
    }
    if (filters.voltageMin) match = match && log.voltage >= filters.voltageMin
    if (filters.voltageMax) match = match && log.voltage <= filters.voltageMax

    return match
  })

  switch (filters.sort) {
    case "oldest":
      filtered.sort((a, b) => parseTimestamp(a.timestamp) - parseTimestamp(b.timestamp))
      break
    case "voltage-desc":
      filtered.sort((a, b) => b.voltage - a.voltage)
      break
    case "voltage-asc":
      filtered.sort((a, b) => a.voltage - b.voltage)
      break
    default:
      filtered.sort((a, b) => parseTimestamp(b.timestamp) - parseTimestamp(a.timestamp))
  }

  return filtered
}

// Parse Timestamp
function parseTimestamp(timestamp) {
  const [date, time] = timestamp.split(" ")
  const [day, month, year] = date.split("-").map(Number)
  const [hour, minute, second] = time.split(":").map(Number)
  return new Date(year, month - 1, day, hour, minute, second)
}

// Parse Time (HH:MM to minutes)
function parseTime(timeStr) {
  if (!timeStr) return 0
  const [hour, minute] = timeStr.split(":").map(Number)
  return hour * 60 + minute
}

// Update Settings
function updateSettings() {
  const newInterval = document.getElementById("time-interval").valueAsNumber

  if (isNaN(newInterval) || newInterval < 1 || newInterval > 60) {
    showSettingsFeedback("Interval must be between 1 and 60 seconds", "error")
    return
  }

  if (dataUpdateInterval !== newInterval * 1000) {
    dataUpdateInterval = newInterval * 1000

    // Update the fetch interval
    if (updateIntervalId) {
      clearInterval(updateIntervalId)
    }
    updateIntervalId = setInterval(fetchAllLogs, dataUpdateInterval)

    document.getElementById("current-interval").textContent = `${newInterval} seconds`
  }

  showSettingsFeedback("Settings updated successfully", "success")
}

// Show Settings Feedback
function showSettingsFeedback(message, type = "success") {
  const feedbackEl = document.getElementById("settings-feedback")
  if (feedbackEl) {
    feedbackEl.textContent = message
    feedbackEl.style.color = type === "error" ? "var(--danger-bg)" : "var(--accent-color)"

    setTimeout(() => {
      feedbackEl.textContent = ""
    }, 3000)
  }
}

// Update Status Info
function updateStatusInfo() {
  const lastUpdateEl = document.getElementById("last-update-time")

  if (lastUpdateEl) {
    const now = new Date()
    const hours = now.getHours().toString().padStart(2, "0")
    const minutes = now.getMinutes().toString().padStart(2, "0")
    const seconds = now.getSeconds().toString().padStart(2, "0")
    lastUpdateEl.textContent = `${hours}:${minutes}:${seconds}`
  }
}

// Screen Switching
function showScreen(screenId) {
  console.log("Switching to screen:", screenId)
  try {
    document.querySelectorAll(".screen").forEach((screen) => screen.classList.remove("active"))
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"))
    const screen = document.getElementById(screenId)
    if (screen) screen.classList.add("active")
    const navItem = document.querySelector(`.nav-item[onclick="showScreen('${screenId}')"]`)
    if (navItem) navItem.classList.add("active")
    const nav = document.querySelector(".navbar-nav")
    if (nav) nav.classList.remove("active")
    if (screenId === "screen1") {
      displayLatestLogs()
    } else if (screenId === "screen2") {
      displayAllLogs()
    } else if (screenId === "screen3") {
      if (!filtersApplied) {
        document.getElementById("filtered-logs-container").style.display = "none"
        document.getElementById("filtered-pagination-controls").style.display = "none"
        showError("filter-feedback", "")
      } else {
        applyFilters()
      }
    }
  } catch (error) {
    console.error("Error switching screen:", error)
    showError(screenId, "Failed to load screen. Check console.")
  }
}

// Display Latest Logs (Screen 1)
function displayLatestLogs() {
  console.log("Displaying latest logs")
  try {
    currentPage = 1
    displayLatestLogsPage(currentPage)

    // Create pagination for latest logs if not exists
    if (!document.getElementById("latest-pagination-controls")) {
      const paginationDiv = document.createElement("div")
      paginationDiv.id = "latest-pagination-controls"
      paginationDiv.className = "pagination-controls pagination-single-line"
      const container = document.querySelector("#screen1 .table-container")
      if (container) {
        container.appendChild(paginationDiv)
      }
    }

    // Render pagination controls for latest logs
    renderPaginationControls(allLogs.length, "latest-pagination-controls")
  } catch (error) {
    console.error("Error displaying latest logs:", error)
    showError("screen1", "Error displaying logs. Check console.")
  }
}

// Display Latest Logs Page - For screen 1 pagination
function displayLatestLogsPage(page) {
  console.log(`Displaying latest logs page ${page}`)
  try {
    const logsPerPage = 4 // Show 4 logs per page in screen 1
    const start = (page - 1) * logsPerPage
    const end = start + logsPerPage
    const logsToDisplay = allLogs.slice(start, end)

    const logsBody = document.getElementById("latest-logs-body")
    if (!logsBody) {
      console.warn("latest-logs-body element not found")
      showError("screen1", "UI error: Table not found.")
      return
    }

    logsBody.innerHTML = ""
    if (!logsToDisplay.length) {
      logsBody.innerHTML = '<tr><td colspan="4">No logs available</td></tr>'
      return
    }

    logsToDisplay.forEach((log) => {
      const row = document.createElement("tr")
      row.style.animation = "fadeIn 0.3s ease-in"
      row.innerHTML = `
      <td>${log.timestamp}</td>
      <td>${log.voltage}</td>
      <td>${log.current}</td>
      <td>${log.power}</td>
    `
      logsBody.appendChild(row)
    })
  } catch (error) {
    console.error("Error displaying latest logs page:", error)
    showError("screen1", "Error displaying logs. Check console.")
  }
}

// Display All Logs (Screen 2)
function displayAllLogs() {
  console.log("Displaying all logs")
  // Don't reset currentPage here to maintain pagination state
  displayLogsPage(currentPage, allLogs.slice(4), "logs-container", "pagination-controls")
}

// Display Logs Page
function displayLogsPage(page, logs, containerId, paginationId) {
  console.log(`Displaying logs page ${page} for ${containerId}`)
  try {
    const logsPerPage = logsPerTable * tablesPerPage
    const start = (page - 1) * logsPerPage
    const end = start + logsPerPage
    const logsToDisplay = logs.slice(start, end)

    const logsContainer = document.getElementById(containerId)
    if (!logsContainer) {
      console.warn(`${containerId} element not found`)
      showError(
        containerId === "filtered-logs-container" ? "screen3" : "screen2",
        "UI error: Logs container not found.",
      )
      return
    }
    logsContainer.innerHTML = ""
    if (!logs.length) {
      logsContainer.innerHTML = '<p style="text-align: center; padding: 1rem;">No logs available.</p>'
      document.getElementById(paginationId).innerHTML = ""
      if (containerId === "filtered-logs-container") {
        showError("filter-feedback", "No logs match the filters.")
      }
      return
    }

    for (let i = 0; i < logsToDisplay.length; i += logsPerTable) {
      const tableLogs = logsToDisplay.slice(i, i + logsPerTable)
      const table = document.createElement("table")
      table.innerHTML = `
      <thead>
        <tr>
          <th>Timestamp</th>
          <th>Voltage (V)</th>
          <th>Current (A)</th>
          <th>Power (W)</th>
        </tr>
      </thead>
      <tbody>
        ${tableLogs
          .map(
            (log) => `
          <tr style="animation: fadeIn 0.3s ease-in;">
            <td>${log.timestamp}</td>
            <td>${log.voltage}</td>
            <td>${log.current}</td>
            <td>${log.power}</td>
          </tr>
        `,
          )
          .join("")}
      </tbody>
    `
      logsContainer.appendChild(table)
    }

    renderPaginationControls(logs.length, paginationId)
  } catch (error) {
    console.error(`Error displaying logs page for ${containerId}:`, error)
    showError(
      containerId === "filtered-logs-container" ? "screen3" : "screen2",
      "Error displaying logs. Check console.",
    )
  }
}

// Render Pagination Controls
function renderPaginationControls(totalLogs, paginationId) {
  console.log(`Rendering pagination controls for ${paginationId}, total logs: ${totalLogs}`)
  try {
    const logsPerPage = paginationId === "latest-pagination-controls" ? 4 : logsPerTable * tablesPerPage
    const totalPages = Math.ceil(totalLogs / logsPerPage)
    const controlsDiv = document.getElementById(paginationId)
    if (!controlsDiv) {
      console.warn(`${paginationId} element not found`)
      return
    }
    controlsDiv.innerHTML = ""

    // Add single-line class to ensure horizontal layout
    controlsDiv.classList.add("pagination-single-line")

    // Don't render pagination if there's only one page
    if (totalPages <= 1) {
      return
    }

    // For screen1, we want a simpler pagination that just shifts data
    if (paginationId === "latest-pagination-controls") {
      const prevBtn = document.createElement("button")
      prevBtn.innerText = "«"
      prevBtn.disabled = currentPage === 1
      prevBtn.onclick = () => {
        if (currentPage > 1) {
          currentPage--
          displayLatestLogsPage(currentPage)
        }
      }
      controlsDiv.appendChild(prevBtn)

      const pageInfo = document.createElement("span")
      pageInfo.className = "pagination-info"
      pageInfo.innerText = `Page ${currentPage} of ${totalPages}`
      controlsDiv.appendChild(pageInfo)

      const nextBtn = document.createElement("button")
      nextBtn.innerText = "»"
      nextBtn.disabled = currentPage === totalPages
      nextBtn.onclick = () => {
        if (currentPage < totalPages) {
          currentPage++
          displayLatestLogsPage(currentPage)
        }
      }
      controlsDiv.appendChild(nextBtn)
      return
    }

    // For other screens, use the improved pagination with page numbers
    const maxButtons = 5
    const startPage = Math.max(1, Math.min(currentPage - Math.floor(maxButtons / 2), totalPages - maxButtons + 1))
    const endPage = Math.min(totalPages, startPage + maxButtons - 1)

    // Previous page button
    const prevBtn = document.createElement("button")
    prevBtn.innerText = "«"
    prevBtn.disabled = currentPage === 1
    prevBtn.onclick = () => {
      if (currentPage > 1) {
        currentPage--
        if (paginationId === "filtered-pagination-controls") {
          displayLogsPage(currentPage, filteredLogs, "filtered-logs-container", "filtered-pagination-controls")
        } else {
          displayLogsPage(currentPage, allLogs.slice(4), "logs-container", "pagination-controls")
        }
      }
    }
    controlsDiv.appendChild(prevBtn)

    // First page button if not visible in current range
    if (startPage > 1) {
      const firstBtn = document.createElement("button")
      firstBtn.innerText = "1"
      firstBtn.onclick = () => {
        currentPage = 1
        if (paginationId === "filtered-pagination-controls") {
          displayLogsPage(currentPage, filteredLogs, "filtered-logs-container", "filtered-pagination-controls")
        } else {
          displayLogsPage(currentPage, allLogs.slice(4), "logs-container", "pagination-controls")
        }
      }
      controlsDiv.appendChild(firstBtn)

      // Add ellipsis if there's a gap
      if (startPage > 2) {
        const ellipsis = document.createElement("span")
        ellipsis.innerText = "..."
        ellipsis.className = "pagination-ellipsis"
        controlsDiv.appendChild(ellipsis)
      }
    }

    // Page number buttons
    for (let i = startPage; i <= endPage; i++) {
      const btn = document.createElement("button")
      btn.innerText = i
      btn.className = i === currentPage ? "active" : ""
      btn.disabled = i === currentPage
      btn.onclick = () => {
        currentPage = i
        if (paginationId === "filtered-pagination-controls") {
          displayLogsPage(currentPage, filteredLogs, "filtered-logs-container", "filtered-pagination-controls")
        } else {
          displayLogsPage(currentPage, allLogs.slice(4), "logs-container", "pagination-controls")
        }
      }
      controlsDiv.appendChild(btn)
    }

    // Last page button if not visible in current range
    if (endPage < totalPages) {
      // Add ellipsis if there's a gap
      if (endPage < totalPages - 1) {
        const ellipsis = document.createElement("span")
        ellipsis.innerText = "..."
        ellipsis.className = "pagination-ellipsis"
        controlsDiv.appendChild(ellipsis)
      }

      const lastBtn = document.createElement("button")
      lastBtn.innerText = totalPages
      lastBtn.onclick = () => {
        currentPage = totalPages
        if (paginationId === "filtered-pagination-controls") {
          displayLogsPage(currentPage, filteredLogs, "filtered-logs-container", "filtered-pagination-controls")
        } else {
          displayLogsPage(currentPage, allLogs.slice(4), "logs-container", "pagination-controls")
        }
      }
      controlsDiv.appendChild(lastBtn)
    }

    // Next page button
    const nextBtn = document.createElement("button")
    nextBtn.innerText = "»"
    nextBtn.disabled = currentPage === totalPages
    nextBtn.onclick = () => {
      if (currentPage < totalPages) {
        currentPage++
        if (paginationId === "filtered-pagination-controls") {
          displayLogsPage(currentPage, filteredLogs, "filtered-logs-container", "filtered-pagination-controls")
        } else {
          displayLogsPage(currentPage, allLogs.slice(4), "logs-container", "pagination-controls")
        }
      }
    }
    controlsDiv.appendChild(nextBtn)
  } catch (error) {
    console.error(`Error rendering pagination controls for ${paginationId}:`, error)
    showError(
      paginationId === "filtered-pagination-controls" ? "screen3" : "screen2",
      "Error rendering pagination. Check console.",
    )
  }
}

// Fetch Logs from dataLogs
function fetchAllLogs() {
  console.log("Fetching all logs")
  try {
    firebase
      .database()
      .ref("dataLogs")
      .once("value")
      .then((snapshot) => {
        const data = snapshot.val()
        allLogs = data
          ? Object.keys(data)
              .map((key) => ({ key, ...data[key] }))
              .sort((a, b) => parseTimestamp(b.timestamp) - parseTimestamp(a.timestamp))
          : []
        console.log("Fetched logs:", allLogs.length)
        updateStatusInfo()
        const activeScreen = document.querySelector(".screen.active")?.id
        if (activeScreen === "screen1") {
          displayLatestLogs()
        } else if (activeScreen === "screen2") {
          displayAllLogs()
        } else if (activeScreen === "screen3" && filtersApplied) {
          applyFilters()
        }
      })
      .catch((error) => {
        console.error("Fetch error:", error)
        showError("logs-container", "Failed to fetch logs. Please try again.")
        showError("filtered-logs-container", "Failed to fetch logs. Please try again.")
      })
  } catch (error) {
    console.error("Error in fetchAllLogs:", error)
    showError("logs-container", "Error fetching logs. Check console.")
    showError("filtered-logs-container", "Error fetching logs. Check console.")
  }
}

// Initial fetch and set interval
fetchAllLogs()
updateIntervalId = setInterval(fetchAllLogs, dataUpdateInterval)

// Clear All Logs
function clearAllLogs() {
  console.log("Clearing all logs")
  try {
    if (confirm("Are you sure you want to delete ALL logs?")) {
      const spinnerContainer = document.querySelector(".screen.active .table-container")
      if (spinnerContainer) {
        spinnerContainer.innerHTML = '<span class="spinner active">Processing...</span>'
      }
      firebase
        .database()
        .ref("dataLogs")
        .once("value")
        .then((snapshot) => {
          const allData = snapshot.val()
          if (allData) {
            deletedLogs = Object.entries(allData).map(([key, value]) => ({ key, ...value }))
            firebase
              .database()
              .ref("dataLogs")
              .remove()
              .then(() => {
                console.log("Logs cleared successfully")
                fetchAllLogs()
                if (spinnerContainer) {
                  spinnerContainer.innerHTML = "<p style='text-align: center; padding: 1rem;'>All logs deleted.</p>"
                }
                clearTimeout(undoTimeout)
                undoTimeout = setTimeout(() => {
                  deletedLogs = null
                }, 10000)
              })
              .catch((error) => {
                console.error("Clear error:", error)
                if (spinnerContainer) {
                  spinnerContainer.innerHTML = "<p style='text-align: center; padding: 1rem;'>Failed to clear logs.</p>"
                }
                showError("screen2", "Failed to clear logs. Check database permissions.")
              })
          } else {
            if (spinnerContainer) {
              spinnerContainer.innerHTML = "<p style='text-align: center; padding: 1rem;'>No logs to clear.</p>"
            }
          }
        })
        .catch((error) => {
          console.error("Query error:", error)
          if (spinnerContainer) {
            spinnerContainer.innerHTML = "<p style='text-align: center; padding: 1rem;'>Failed to fetch logs.</p>"
          }
          showError("screen2", "Error fetching logs for clearing. Check console.")
        })
    }
  } catch (error) {
    console.error("Error in clearAllLogs:", error)
    showError("screen2", "Error clearing logs. Check console.")
  }
}

// Render Charts
function renderCharts(filteredLogs) {
  console.log("Rendering charts for", filteredLogs.length, "logs")
  try {
    const barCtx = document.getElementById("barChart")?.getContext("2d")
    const doughnutCtx = document.getElementById("doughnutChart")?.getContext("2d")

    if (!barCtx || !doughnutCtx) {
      console.warn("Chart canvases not found")
      showError("screen3", "UI error: Chart canvases not found. Ensure canvas elements are in index.html.")
      return
    }

    if (barChart) barChart.destroy()
    if (doughnutChart) doughnutChart.destroy()

    barChart = new Chart(barCtx, {
      type: "bar",
      data: {
        labels: filteredLogs.map((log) => log.timestamp),
        datasets: [
          {
            label: "Voltage (V)",
            data: filteredLogs.map((log) => log.voltage),
            backgroundColor: "rgba(75, 192, 192, 0.6)",
            borderColor: "rgba(75, 192, 192, 1)",
            borderWidth: 1,
          },
          {
            label: "Current (A)",
            data: filteredLogs.map((log) => log.current),
            backgroundColor: "rgba(255, 99, 132, 0.6)",
            borderColor: "rgba(255, 99, 132, 1)",
            borderWidth: 1,
          },
          {
            label: "Power (W)",
            data: filteredLogs.map((log) => log.power),
            backgroundColor: "rgba(54, 162, 235, 0.6)",
            borderColor: "rgba(54, 162, 235, 1)",
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        scales: {
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Value",
              color: document.body.getAttribute("data-theme") === "dark" ? "#e0e0e0" : "#333",
            },
          },
          x: {
            title: {
              display: true,
              text: "Timestamp",
              color: document.body.getAttribute("data-theme") === "dark" ? "#e0e0e0" : "#333",
            },
            ticks: { autoSkip: true, maxTicksLimit: 10 },
          },
        },
        plugins: {
          legend: {
            position: "top",
            labels: { color: document.body.getAttribute("data-theme") === "dark" ? "#e0e0e0" : "#333" },
          },
          title: {
            display: true,
            text: "Filtered Data Metrics",
            color: document.body.getAttribute("data-theme") === "dark" ? "#e0e0e0" : "#333",
          },
        },
      },
    })

    const voltageRanges = {
      low: filteredLogs.filter((log) => log.voltage < 210).length,
      medium: filteredLogs.filter((log) => log.voltage >= 210 && log.voltage <= 220).length,
      high: filteredLogs.filter((log) => log.voltage > 220).length,
    }

    doughnutChart = new Chart(doughnutCtx, {
      type: "doughnut",
      data: {
        labels: ["<210V", "210-220V", ">220V"],
        datasets: [
          {
            data: [voltageRanges.low, voltageRanges.medium, voltageRanges.high],
            backgroundColor: ["rgba(255, 99, 132, 0.6)", "rgba(54, 162, 235, 0.6)", "rgba(75, 192, 192, 0.6)"],
            borderColor: ["rgba(255, 99, 132, 1)", "rgba(54, 162, 235, 1)", "rgba(75, 192, 192, 1)"],
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: "top",
            labels: { color: document.body.getAttribute("data-theme") === "dark" ? "#e0e0e0" : "#333" },
          },
          title: {
            display: true,
            text: "Voltage Distribution",
            color: document.body.getAttribute("data-theme") === "dark" ? "#e0e0e0" : "#333",
          },
        },
      },
    })

    console.log("Charts rendered successfully")
  } catch (error) {
    console.error("Error rendering charts:", error)
    showError("screen3", "Error rendering charts. Check console.")
  }
}

// Event Listeners
document.addEventListener("DOMContentLoaded", () => {
  console.log("DOM loaded, setting up event listeners")
  try {
    document.querySelectorAll(".nav-item").forEach((item) => {
      item.addEventListener("click", function () {
        const screenId = this.getAttribute("onclick").match(/'([^']+)'/)[1]
        showScreen(screenId)
      })
    })

    const hamburger = document.querySelector(".hamburger")
    if (hamburger) {
      hamburger.addEventListener("click", toggleNav)
    } else {
      console.warn("Hamburger element not found")
    }

    const themeToggle = document.querySelector(".theme-toggle")
    if (themeToggle) {
      themeToggle.addEventListener("click", toggleTheme)
    } else {
      console.warn("Theme toggle element not found")
    }

    const clearButton = document.querySelector("#screen2 .btn-danger")
    if (clearButton) {
      clearButton.addEventListener("click", clearAllLogs)
    } else {
      console.warn("Clear all logs button not found")
    }

    const applySettingsBtn = document.getElementById("apply-settings")
    if (applySettingsBtn) {
      applySettingsBtn.addEventListener("click", updateSettings)
    } else {
      console.warn("Apply settings button not found")
    }

    document.getElementById("time-interval").value = dataUpdateInterval / 1000
    document.getElementById("current-interval").textContent = `${dataUpdateInterval / 1000} seconds`

    console.log("Performing initial actions")
  } catch (error) {
    console.error("Error setting up event listeners:", error)
    document.body.innerHTML =
      "<p style='text-align: center; color: red; padding: 1rem;'>Failed to initialize application. Check console.</p>"
  }
})

function downloadPDF() {
  console.log("Initiating PDF download")
  if (filteredLogs.length === 0) {
    showError("filter-feedback", "No data to download.")
    return
  }
  try {
    const { jsPDF } = window.jspdf
    const doc = new jsPDF()

    const title = "Filtered Substation Logs"
    doc.setFontSize(14)
    doc.text(title, 14, 15)

    const columns = ["Timestamp", "Voltage (V)", "Current (A)", "Power (W)"]
    const rows = filteredLogs.map((log) => [log.timestamp, log.voltage, log.current, log.power])

    doc.autoTable({
      head: [columns],
      body: rows,
      startY: 20,
      theme: "grid",
      styles: { fontSize: 10 },
      headStyles: { fillColor: [200, 200, 200] },
    })

    doc.save("filtered_logs.pdf")
    console.log("PDF download triggered")
  } catch (error) {
    console.error("Error generating PDF:", error)
    showError("filter-feedback", "Failed to generate PDF. Check console.")
  }
}

function downloadCSV() {
  console.log("Initiating CSV download")
  if (filteredLogs.length === 0) {
    showError("filter-feedback", "No data to download.")
    return
  }
  try {
    const title = "Filtered Substation Logs"
    const spacer = ""
    const columns = ["Timestamp", "Voltage (V)", "Current (A)", "Power (W)"]

    const rows = filteredLogs.map((log) => [log.timestamp, log.voltage, log.current, log.power].join(","))

    const csvContent = [title, spacer, columns.join(","), ...rows].join("\n")

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)

    const link = document.createElement("a")
    link.href = url
    link.setAttribute("download", "filtered_logs.csv")
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    console.log("CSV download triggered")
  } catch (error) {
    console.error("Error generating CSV:", error)
    showError("filter-feedback", "Failed to generate CSV. Check console.")
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const style = document.createElement("style")
  style.textContent = `
    .pagination-ellipsis {
      display: inline-block;
      padding: 5px 8px;
      margin: 0 2px;
    }
    
    #pagination-controls button.active,
    #filtered-pagination-controls button.active,
    #latest-pagination-controls button.active {
      background-color: var(--accent-color);
      color: white;
    }
    
    .pagination-single-line {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: center;
      gap: 5px;
    }
    
    .pagination-info {
      margin: 0 10px;
      font-size: 0.9rem;
    }
  `
  document.head.appendChild(style)
})
