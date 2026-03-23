angular.module('timeTrackerApp')
  .controller('dashboardController', ['$scope', '$interval', '$location', 'leaveService', '$http', function($scope, $interval, $location, leaveService, $http) {
    // Check authentication
    var access_token = localStorage.getItem('access_token');
    if (!access_token) {
      $location.path('/login');
      return;
    }

    $scope.loggedInUser = null;

    // Fetch user data from backend
    $http({
      method: 'GET',
      url: 'http://127.0.0.1:8000/api/users/', // Make sure this endpoint returns current user
      headers: {
        'Authorization': 'Bearer ' + access_token
      }
    }).then(function(response) {
      // Assuming only one user is returned, else filter by username
      $scope.loggedInUser = response.data[0] || response.data;
      initAfterUserLoad();
    }).catch(function(error) {
      localStorage.removeItem('access_token');
      $location.path('/login');
    });

    // All logic after user is loaded
    function initAfterUserLoad() {
      // Project and Billable
      $scope.projectName = '';
      $scope.isBillable = false;

      // Live clock
      $scope.currentTime = new Date();
      $interval(function() {
        $scope.currentTime = new Date();
        updateSessionTimer();
      }, 1000);

      // Current date and time
      $scope.currentDateTime = moment().format('dddd, MMMM Do YYYY, h:mm A');

      // Attendance Data
      $scope.attendanceHistory = [];

      // Attendance Summary
      $scope.attendanceSummary = {
        totalDays: 0,
        presentDays: 0,
        absentDays: 0,
        totalHours: '00:00'
      };

      // Session Timer
      $scope.sessionTimer = '';
      var breakActive = false;
      var breakStart = null;

      function getToday() {
        return new Date().toISOString().slice(0, 10);
      }

      function getTodayEntry() {
        var today = getToday();
        return $scope.attendanceHistory.find(function(a) { return a.date === today; });
      }

      // Attendance fetch from backend
      function loadAttendance() {
        $http.get('http://127.0.0.1:8000/api/attendance/?user__username=' + $scope.loggedInUser.username)
          .then(function(response) {
            $scope.attendanceHistory = response.data;
            calculateAttendanceSummary();
            updateTodaySession();
            renderAttendanceHotTable();
            initCheckState();
          });
      }

      // Attendance save to backend
      function saveTodayEntry(entry) {
        // If entry has id, PATCH; else POST
        if (entry.id) {
          $http.patch('http://127.0.0.1:8000/api/attendance/' + entry.id + '/', entry)
            .then(function() { loadAttendance(); });
        } else {
          $http.post('http://127.0.0.1:8000/api/attendance/', Object.assign({}, entry, {user: $scope.loggedInUser.id}))
            .then(function() { loadAttendance(); });
        }
      }

      function parseTimeString(timeStr) {
        if (!timeStr) return null;
        var parts = timeStr.split(' - ');
        var start = parts[0];
        var end = parts[1];
        return { start, end };
      }

      function getBreakSeconds(breaks) {
        var total = 0;
        if (!breaks) return 0;
        breaks.forEach(function(b) {
          if (typeof b === 'string' && b.includes(' - ')) {
            var times = b.split(' - ');
            var start = times[0], end = times[1];
            if (start && end) {
              var today = getToday();
              var s = new Date(today + 'T' + start);
              var e = new Date(today + 'T' + end);
              if (!isNaN(s) && !isNaN(e)) {
                total += Math.max(0, (e - s) / 1000);
              }
            }
          }
          else if (typeof b === 'object' && b.start && b.end) {
            var s = new Date(b.start);
            var e = new Date(b.end);
            if (!isNaN(s) && !isNaN(e)) {
              total += Math.max(0, (e - s) / 1000);
            }
          }
        });
        return total;
      }

      function formatDuration(seconds) {
        if (isNaN(seconds) || seconds < 0) return '00:00';
        var h = Math.floor(seconds / 3600);
        var m = Math.floor((seconds % 3600) / 60);
        return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
      }

      function updateSessionTimer() {
        var todayEntry = getTodayEntry();
        if (todayEntry && todayEntry.checkIn && !todayEntry.checkOut) {
          var today = getToday();
          var checkInTime = new Date(today + 'T' + todayEntry.checkIn);
          var now = new Date();
          var totalSeconds = Math.floor((now - checkInTime) / 1000);

          var breakSeconds = getBreakSeconds(todayEntry.breaks);
          if (breakActive && breakStart) {
            var ongoing = Math.floor((now - breakStart) / 1000);
            breakSeconds += ongoing;
          }
          var sessionSeconds = Math.max(0, totalSeconds - breakSeconds);
          $scope.sessionTimer = formatDuration(sessionSeconds);
        } else {
          $scope.sessionTimer = '';
        }
      }

      // Check In
      $scope.checkIn = function() {
        var now = new Date();
        var today = getToday();
        var checkInStr = now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

        // Remove today's entry if exists
        $scope.attendanceHistory = $scope.attendanceHistory.filter(function(a) { return a.date !== today; });
        var entry = {
          date: today,
          checkIn: checkInStr,
          checkOut: '',
          breaks: [],
          project: $scope.projectName || '',
          isBillable: !!$scope.isBillable,
          duration: '',
          user: $scope.loggedInUser.id
        };
        saveTodayEntry(entry);
      };

      // Check Out
      $scope.checkOut = function() {
        var now = new Date();
        var today = getToday();
        var checkOutStr = now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        var todayEntry = getTodayEntry();
        if (todayEntry) {
          todayEntry.checkOut = checkOutStr;

          // If break is active, auto end it
          if (breakActive && breakStart) {
            var breakEnd = now;
            var breakStartStr = breakStart.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            var breakEndStr = breakEnd.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            todayEntry.breaks = todayEntry.breaks || [];
            todayEntry.breaks.push(breakStartStr + ' - ' + breakEndStr);
            breakActive = false;
            breakStart = null;
          }

          // Calculate duration (subtract breaks)
          var checkInTime = new Date(today + 'T' + todayEntry.checkIn);
          var checkOutTime = now;
          var totalSeconds = Math.floor((checkOutTime - checkInTime) / 1000);
          var breakSeconds = getBreakSeconds(todayEntry.breaks);
          var sessionSeconds = Math.max(0, totalSeconds - breakSeconds);
          todayEntry.duration = formatDuration(sessionSeconds);

          saveTodayEntry(todayEntry);
        }
      };

      // Take/End Break with single button
      $scope.toggleBreak = function() {
        var todayEntry = getTodayEntry();
        if (!todayEntry) return;

        if (!breakActive) {
          // Start break
          breakActive = true;
          breakStart = new Date();
          todayEntry.breaks = todayEntry.breaks || [];
          todayEntry.breaks.push({ start: breakStart.toISOString(), end: null });
          saveTodayEntry(todayEntry);
        } else {
          // End break
          var breakEnd = new Date();
          var lastBreak = todayEntry.breaks[todayEntry.breaks.length - 1];
          if (lastBreak && typeof lastBreak === 'object' && !lastBreak.end) {
            lastBreak.end = breakEnd.toISOString();
            var startStr = new Date(lastBreak.start).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            var endStr = new Date(lastBreak.end).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            todayEntry.breaks[todayEntry.breaks.length - 1] = startStr + ' - ' + endStr;
          }
          breakActive = false;
          breakStart = null;
          saveTodayEntry(todayEntry);
        }
      };

      $scope.isOnBreak = function() {
        return breakActive;
      };

      // Track check-in/out state
      $scope.hasCheckedIn = false;
      $scope.hasCheckedOut = false;

      function initCheckState() {
        var todayEntry = getTodayEntry();
        if (todayEntry) {
          $scope.hasCheckedIn = !!todayEntry.checkIn;
          $scope.hasCheckedOut = !!todayEntry.checkOut;
        } else {
          $scope.hasCheckedIn = false;
          $scope.hasCheckedOut = false;
        }
      }

      $scope.toggleCheckInOut = function() {
        if (!$scope.hasCheckedIn) {
          $scope.checkIn();
          $scope.hasCheckedIn = true;
          $scope.hasCheckedOut = false;
        } else if (!$scope.hasCheckedOut) {
          $scope.checkOut();
          $scope.hasCheckedOut = true;
        }
      };

      $scope.logout = function() {
        localStorage.removeItem('access_token');
        $location.path('/login');
      };

      function renderAttendanceHotTable() {
        var container = document.getElementById('attendanceHot');
        if (container && $scope.attendanceHistory && $scope.attendanceHistory.length > 0) {
          var hotData = $scope.attendanceHistory.map(function(row) {
            return [
              row.date || '',
              row.checkIn || '',
              row.checkOut || '',
              (row.breaks || []).join(', '),
              row.duration || ''
            ];
          });
          if (container.handsontableInstance) {
            container.handsontableInstance.destroy();
          }
          var hot = new Handsontable(container, {
            data: hotData,
            colHeaders: ['Date', 'Check-In', 'Check-Out', 'Breaks', 'Duration'],
            rowHeaders: true,
            width: '100%',
            height: 320,
            stretchH: 'all',
            licenseKey: 'non-commercial-and-evaluation',
            readOnly: true
          });
          container.handsontableInstance = hot;
        }
      }

      function updateTodaySession() {
        var today = new Date().toISOString().slice(0, 10);
        var entries = $scope.attendanceHistory || [];
        var todayEntry = entries.find(function(e) { return e.date === today; }) || {};

        $scope.todaySession = {
          checkIn: todayEntry.checkIn || '---',
          checkOut: todayEntry.checkOut || '---',
          breaks: todayEntry.breaks || [],
          duration: todayEntry.duration || '00:00',
          project: todayEntry.project || '---'
        };
      }

      // Leave form model
      $scope.leaveForm = { from: '', to: '', reason: '' };
      $scope.leaveRequests = leaveService.getLeavesForUser($scope.loggedInUser.username);

      $scope.openLeaveModal = function() {
        $scope.leaveForm = { from: '', to: '', reason: '' };
        $('#leaveModal').modal('show');
      };

      $scope.applyLeave = function() {
        var today = new Date().toISOString().slice(0, 10);
        if (
          !$scope.leaveForm.from ||
          !$scope.leaveForm.to ||
          !$scope.leaveForm.reason ||
          $scope.leaveForm.from < today ||
          $scope.leaveForm.to < $scope.leaveForm.from
        ) {
          alert('Please select valid future dates for leave.');
          return;
        }
        leaveService.applyLeave({
          id: Date.now(),
          username: $scope.loggedInUser.username,
          from: $scope.leaveForm.from,
          to: $scope.leaveForm.to,
          reason: $scope.leaveForm.reason,
          status: 'Pending'
        });
        $scope.leaveRequests = leaveService.getLeavesForUser($scope.loggedInUser.username);
        $('#leaveModal').modal('hide');
      };

      $scope.todayDate = new Date().toISOString().slice(0, 10);

      function calculateAttendanceSummary() {
        const history = $scope.attendanceHistory || [];
        const totalDays = moment().daysInMonth();
        const presentDays = history.length;
        const absentDays = totalDays - presentDays;
        let totalMinutes = 0;

        history.forEach(entry => {
          if (entry.duration) {
            const [h, m] = entry.duration.split(':').map(Number);
            totalMinutes += h * 60 + m;
          }
        });

        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;

        $scope.attendanceSummary = {
          totalDays,
          presentDays,
          absentDays,
          totalHours: `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
        };
      }

      // Initial load
      loadAttendance();
    }
  }]);