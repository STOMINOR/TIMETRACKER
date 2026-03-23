angular.module('timeTrackerApp')    
  .service('userService', function() {
    var defaultUsers = [
      { username: 'admin', password: 'admin123', role: 'admin', name: 'Administrator' },
      { username: 'employee1', password: 'emp123', role: 'employee', name: 'Sample Employee' }
    ];

    // Initialize users in localStorage if not present
    function getUsersFromStorage() {
      var stored = localStorage.getItem('users');
      if (stored) {
        return JSON.parse(stored);
      } else {
        localStorage.setItem('users', JSON.stringify(defaultUsers));
        return defaultUsers.slice();
      }
    }

    function saveUsersToStorage(users) {
      localStorage.setItem('users', JSON.stringify(users));
    }

    this.validateUser = function(username, password) {
      var users = getUsersFromStorage();
      for (var i = 0; i < users.length; i++) {
        if (users[i].username === username && users[i].password === password) {
          return users[i];
        }
      }
      return null;
    };

    this.addUser = function(userObj) {
      var users = getUsersFromStorage();
      users.push(userObj);
      saveUsersToStorage(users);
    };

    this.getAllUsers = function() {
      return getUsersFromStorage();
    };

    this.getEmployees = function() {
      return getUsersFromStorage().filter(function(u) {
        return u.role === 'employee';
      });
    };

    // Returns array of unique roles using underscore.js
    this.getUniqueRoles = function() {
      var users = getUsersFromStorage();
      // _.pluck(users, 'role') se sab roles ki array, _.uniq se unique roles
      return _.uniq(_.pluck(users, 'role'));
    };
  });