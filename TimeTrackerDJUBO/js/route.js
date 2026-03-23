angular.module('timeTrackerApp')
  .config(['$routeProvider', '$locationProvider', function($routeProvider, $locationProvider) {
    $routeProvider
      .when('/login', {
        templateUrl: 'partials/login.html',
        controller: 'loginController'
      })
      .when('/dashboard', {
        templateUrl: 'partials/dashboard.html',
        controller: 'dashboardController'
      })
      .when('/admin', {
        templateUrl: 'partials/admin.html',
        controller: 'adminController'
      })
      .otherwise({
        redirectTo: '/login'
      });
    // $locationProvider.html5Mode(true); // Optional
  }]);