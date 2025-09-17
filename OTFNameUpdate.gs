/**
 *
 *
 *
 *UNTESTED USE AT OWN RISK
 *
 *
 *
 * Update your info under the cog ⚙️ to the left, you will need to create script properties with values 
 * username, password
 * Total length of your name should not exceed 18 including spaces could be truncated on screen by ellipsis, looks to be
 * about 12-14 in length before you get truncated.
 * assume 3-4 char for class count but check username with showUsernameWithClassCount function above.
 * First Name + last init + space if you can keep it under 18, class cound will be added assume +3 or +4.
 * Set a trigger ⏰ to the left, add trigger + bottom right, 
 * --function to run = setUsernameWithClassCount
 * --deployment = head
 * --event source = Time-driven
 * --time based trigger = Day timer
 * --Select time of day = Midnight to 1am
 * 
 */
function temp (){
var scriptProperties = PropertiesService.getScriptProperties().getProperties();
Logger.log(scriptProperties.newUsernameStart);

for (var key in scriptProperties) {
  Logger.log('key: %s Data %s!', key, scriptProperties[key]);
}
}

var scriptProperties = PropertiesService.getScriptProperties().getProperties();
var username = scriptProperties.username;
var password = scriptProperties.password;
//props don't keep trailing space
var newUsernameStart = 'Stephen B ';//mind the space
/**
 * Stop updating 
 * Unless you want to get wild 
 */
var authEndpoint = "https://cognito-idp.us-east-1.amazonaws.com/";
var authClientId = "65knvqta6p37efc2l3eh26pl5o";
var maxUserName = 18;
var authExpirationTime = undefined;
var authLatestToken = undefined;
var totalClassesAttended = undefined;

//get Bearer token
function getAuthToken() {
    // If last known token is still valid, use it.
    if (authLatestToken && authExpirationTime && authExpirationTime < new Date().getTime()) {
        return authLatestToken;
    }
    
    // Otherwise, request new token from AWS Cognito
    var params = {
        method: "POST",
        followRedirects: true,
        headers: {
            "Content-Type": "application/x-amz-json-1.1",
            "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth"
        },
        payload: JSON.stringify({
            "AuthParameters": {
                "USERNAME": username,
                "PASSWORD": password
            },
            "AuthFlow": "USER_PASSWORD_AUTH",
            "ClientId": authClientId
        })
    };
    var response = UrlFetchApp.fetch(authEndpoint, params);

    // Verify response
    if (response.getResponseCode() !== 200) {
        throw new Error("Authentication failed: HTTP Response not OK.");
    }
    var data = JSON.parse(response.getContentText());
    if (!data.AuthenticationResult.IdToken) {
        throw new Error("Authentication failed: No token returned.");
    }

    // Set internal vars and return token
    authLatestToken = data.AuthenticationResult.IdToken;
    if (data.AuthenticationResult.exp > 0) {
        authExpirationTime = new Date().getTime() + data.exp * 1000;
    }
    return authLatestToken;
}
//decode jwt from auth to get member UUID in username field
function parseJwt(token) {
    let body = token.split('.')[1];
    let decoded = Utilities.newBlob(Utilities.base64Decode(body)).getDataAsString();
    return JSON.parse(decoded);
};

//get member class total
function memberClassTotal() {
    var memberToken;
    if (!authLatestToken) {
        memberToken = getAuthToken();
    } else {
        memberToken = authLatestToken;
    }

    let memberUUID = parseJwt(memberToken);
    var memberEndpoint = `https://api.orangetheory.co/member/members/${memberUUID.username}?include=memberClassSummary`;

    var params = {
        method: "GET",
        followRedirects: true,
        headers: {
            'Authorization': `Bearer ${memberToken}`

        }
    }
    var response = UrlFetchApp.fetch(memberEndpoint, params);
    var data = JSON.parse(response.getContentText());

    return totalClassesAttended = Number(data.data.memberClassSummary.totalClassesAttended).toFixed();

};

function showUsernameWithClassCount() {
  var currentUserNameLength = (newUsernameStart+memberClassTotal()).length;
  if(maxUserName >= currentUserNameLength){
    Logger.log(`Your Username will be: ${newUsernameStart+memberClassTotal()}`);
  }else{
    throw new Error(`Your Username will be: ${newUsernameStart+memberClassTotal()} but, looks to long by ${currentUserNameLength- maxUserName}`);
  }
}

function setUsernameWithClassCount() {
    var memberToken;
    if (!authLatestToken) {
        memberToken = getAuthToken();
    } else {
        memberToken = authLatestToken;
    }

    let memberUUID = parseJwt(memberToken);
    var memberEndpoint = `https://api.orangetheory.co/member/members/${memberUUID.username}`;

    var params = {
        method: "PUT",
        followRedirects: true,
        headers: {
            'Authorization': `Bearer ${memberToken}`
        },
        payload: JSON.stringify({
            "userName": newUsernameStart + memberClassTotal()
        })
    }
    var response = UrlFetchApp.fetch(memberEndpoint, params);
    var data = JSON.parse(response.getContentText());
    if(data.code === 'SUCCESS'){
      Logger.log(data.code + ` Your New username is ${data.data.userName}`);
    }else{
      throw new Error(JSON.stringify(data));
    }
}
