angular.module('timeTrackerApp')
  .controller('adminController', ['$scope', '$timeout', '$location', '$http', function($scope, $timeout, $location, $http) {
    // Auth check
    var access_token = localStorage.getItem('access_token');
    if (!access_token) {
      $location.path('/login');
      return;
    }

    // Users & Attendance
    $scope.users = [];
    $scope.totalUsers = 0;
    $scope.attendanceList = [];

    // Filters
    $scope.filterDate = '';
    $scope.filterUsername = '';
    $scope.filterProject = '';
    $scope.filterRole = '';

    // Load users from Django backend
    function loadUsers() {
      $http.get('http://127.0.0.1:8000/api/users/').then(function(response) {
        $scope.users = response.data;
        $scope.totalUsers = $scope.users.length;
        loadAttendance();
      });
    }

    // Load attendance from Django backend
    function loadAttendance() {
      $http.get('http://127.0.0.1:8000/api/attendance/').then(function(response) {
        $scope.attendanceList = response.data;
        renderEmployeeHoursChart(getEmployeeData());
      });
    }

    // Approve/Reject entry
    $scope.approveEntry = function(entry) {
      updateAttendanceStatus(entry, 'Approved');
    };
    $scope.rejectEntry = function(entry) {
      updateAttendanceStatus(entry, 'Rejected');
    };

    function updateAttendanceStatus(entry, status) {
      $http.patch('http://127.0.0.1:8000/api/attendance/' + entry.id + '/', { status: status })
        .then(function() { loadAttendance(); });
    }

    // Filtered list for ng-repeat
    $scope.attendanceEntries = function() {
      return $scope.attendanceList.filter(function(row) {
        var matchDate = !$scope.filterDate || row.date === $scope.filterDate;
        var matchUser = !$scope.filterUsername || row.user__username === $scope.filterUsername || row.username === $scope.filterUsername;
        var matchProject = !$scope.filterProject || (row.project && row.project.toLowerCase().indexOf($scope.filterProject.toLowerCase()) !== -1);
        var matchRole = !$scope.filterRole || row.role === $scope.filterRole;
        return matchDate && matchUser && matchProject && matchRole;
      });
    };

    $scope.logout = function() {
      localStorage.removeItem('access_token');
      $location.path('/login');
    };

    // Add User (backend)
    $scope.newUser = {};
    $scope.openAddUserModal = function() {
      $scope.newUser = {};
      $('#addUserModal').modal('show');
    };
    $scope.addUser = function() {
      if (!$scope.newUser.username || !$scope.newUser.password || !$scope.newUser.role) {
        return;
      }
      $http.post('http://127.0.0.1:8000/api/users/', $scope.newUser).then(function() {
        $('#addUserModal').modal('hide');
        loadUsers();
      });
    };

    // Chart Data
    function getEmployeeData() {
      return $scope.users
        .filter(function(user) { return user.role === 'employee'; })
        .map(function(user) {
          var entries = $scope.attendanceList.filter(a => a.user === user.id);
          var totalMinutes = 0;
          var daysPresent = entries.length;
          var totalBreaks = 0;
          entries.forEach(e => {
            if (e.duration) {
              var parts = e.duration.split(':');
              totalMinutes += parseInt(parts[0] || 0) * 60 + parseInt(parts[1] || 0);
            }
            if (Array.isArray(e.breaks)) {
              totalBreaks += e.breaks.length;
            }
          });
          return {
            username: user.username,
            totalHours: Math.round(totalMinutes / 60),
            daysPresent: daysPresent,
            totalBreaks: totalBreaks
          };
        });
    }

    function renderEmployeeHoursChart(employeeData) {
      $timeout(function() {
        var ctx = document.getElementById('employeeHoursChart');
        if (!ctx) return;
        ctx = ctx.getContext('2d');
        if (window.employeeHoursChartInstance) {
          window.employeeHoursChartInstance.destroy();
        }
        window.employeeHoursChartInstance = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: employeeData.map(e => e.username),
            datasets: [
              {
                label: 'Total Hours',
                data: employeeData.map(e => e.totalHours),
                backgroundColor: '#ff8800'
              },
              {
                label: 'Total Days Present',
                data: employeeData.map(e => e.daysPresent),
                backgroundColor: '#4caf50'
              },
              {
                label: 'Total Breaks Taken',
                data: employeeData.map(e => e.totalBreaks),
                backgroundColor: '#2196f3'
              }
            ]
          },
          options: {
            responsive: true,
            plugins: {
              legend: { display: true }
            },
            scales: {
              y: { beginAtZero: true }
            }
          }
        });
      }, 0);
    }

    // Chart filter
    $scope.selectedEmployee = "";
    $scope.filterChartByEmployee = function() {
      var data = getEmployeeData();
      if ($scope.selectedEmployee) {
        data = data.filter(function(e) {
          return e.username === $scope.selectedEmployee;
        });
      }
      renderEmployeeHoursChart(data);
    };

    // Initial load
    loadUsers();
  }]);