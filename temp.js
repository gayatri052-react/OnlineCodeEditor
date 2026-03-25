
.editor-preview{
flex:1;
display:flex;
padding:10px;
gap:10px;
}

#editor{
flex:1;
border-radius:12px;
overflow:hidden;
}

.browser-container{
flex:1;
border-radius:12px;
background:#fff;
overflow:hidden;
display:flex;
flex-direction:column;
}

.browser-top{
height:38px;
background:#e0e0e0;
display:flex;
align-items:center;
padding:0 15px;
gap:8px;
border-bottom:1px solid #ccc;
}

.dot{
width:12px;
height:12px;
border-radius:50%;
}
.red{background:#ff5f57;}
.yellow{background:#ffbd2e;}
.green{background:#28c840;}

.browser-title{
margin-left:15px;
font-size:13px;
color:#333;
font-weight:500;
}

#preview{
flex:1;
border:none;
}

#output{
height:150px;
margin:10px;
background:rgba(0,0,0,0.85);
padding:15px;
border-radius:12px;
overflow:auto;
color:lime;
white-space:pre-wrap;
}