var app = angular.module('timeTrackerApp', ['ngRoute']);


app.run(['$rootScope', '$location', function($rootScope, $location) {
  $rootScope.$on('$routeChangeStart', function(event, next, current) {
    var access_token = localStorage.getItem('access_token');

    if (!access_token && next.$$route && next.$$route.originalPath !== '/login') {
      event.preventDefault();
      $location.path('/login');
    }
  });
}]);